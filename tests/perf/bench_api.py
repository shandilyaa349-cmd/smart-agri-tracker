"""Real HTTP latency benchmark against live PostgreSQL 16-backed FastAPI.

Usage:
    set -a && source /home/antigravity/.ftw_pg.env && set +a
    ./backend/.venv/bin/python tests/perf/bench_api.py
"""
from __future__ import annotations

import math
import os
import statistics
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT / "backend"
UVICORN = BACKEND_DIR / ".venv" / "bin" / "uvicorn"


def percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    k = (len(sorted_vals) - 1) * (pct / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return sorted_vals[int(k)]
    return sorted_vals[f] * (c - k) + sorted_vals[c] * (k - f)


def bench_endpoint(base_url: str, path: str, *, method: str = "GET", json_body: dict | None = None, headers: dict | None = None, n: int = 100, concurrency: int = 10) -> dict:
    import threading
    tls = threading.local()

    def _get_client() -> httpx.Client:
        c = getattr(tls, "client", None)
        if c is None:
            c = httpx.Client(base_url=base_url, timeout=10.0)
            tls.client = c
        return c

    clients: list[httpx.Client] = []
    lock = threading.Lock()

    def _one(_: int) -> tuple[int, float]:
        c = _get_client()
        with lock:
            if c not in clients:
                clients.append(c)
        t0 = time.perf_counter()
        if method == "GET":
            r = c.get(path, headers=headers)
        else:
            r = c.post(path, json=json_body, headers=headers)
        return r.status_code, (time.perf_counter() - t0) * 1000.0

    with ThreadPoolExecutor(max_workers=concurrency) as ex:
        results = list(ex.map(_one, range(n)))
    for c in clients:
        c.close()

    codes = [c for c, _ in results]
    latencies = sorted(ms for _, ms in results)
    ok = sum(1 for c in codes if 200 <= c < 300)
    return {
        "endpoint": f"{method} {path}",
        "requests": n,
        "concurrency": concurrency,
        "ok": ok,
        "errors": n - ok,
        "p50_ms": round(percentile(latencies, 50), 2),
        "p95_ms": round(percentile(latencies, 95), 2),
        "p99_ms": round(percentile(latencies, 99), 2),
        "mean_ms": round(statistics.mean(latencies), 2),
    }


def main() -> None:
    env = os.environ.copy()
    env.setdefault("APP_ENV", "development")
    env["RATE_LIMIT_ENABLED"] = "false"
    port = int(env.get("BENCH_PORT", "18000"))
    base_url = f"http://127.0.0.1:{port}"

    proc = subprocess.Popen(
        [str(UVICORN), "app.main:app", "--host", "127.0.0.1", "--port", str(port), "--log-level", "warning"],
        cwd=str(BACKEND_DIR),
        env=env,
    )
    try:
        for _ in range(50):
            try:
                if httpx.get(f"{base_url}/ready", timeout=1.0).status_code == 200:
                    break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Server did not become ready on time.")

        # Login once using synthetic seeded buyer account
        login = httpx.post(
            f"{base_url}/api/v1/auth/login",
            json={
                "email": "reviewer.buyer@example.com",
                "password": env.get("SEED_REVIEWER_PASSWORD", "LocalDevOnly!ChangeMe2026"),
            },
            timeout=5.0,
        )
        assert login.status_code == 200, login.text
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        rows = [
            bench_endpoint(base_url, "/health", n=100, concurrency=10),
            bench_endpoint(base_url, "/ready", n=100, concurrency=10),
            bench_endpoint(base_url, "/api/v1/listings?q=Cavendish", n=100, concurrency=10),
            bench_endpoint(base_url, "/api/v1/rfqs?destination_country=AE", n=100, concurrency=10),
            bench_endpoint(base_url, "/api/v1/sources", n=100, concurrency=10),
            bench_endpoint(base_url, "/api/v1/me", headers=headers, n=100, concurrency=10),
            bench_endpoint(
                base_url,
                "/api/v1/ai/landed-cost",
                method="POST",
                json_body={"quantity": "20", "unit": "mt", "fob_unit_price": "395", "currency_code": "USD", "freight_total": "1500", "duty_pct": "5"},
                n=100,
                concurrency=10,
            ),
        ]
        print(f"Benchmark complete against {base_url} (PostgreSQL 16):")
        for r in rows:
            print(
                f"  {r['endpoint']:<42} n={r['requests']} conc={r['concurrency']} ok={r['ok']} err={r['errors']} "
                f"p50={r['p50_ms']}ms p95={r['p95_ms']}ms p99={r['p99_ms']}ms mean={r['mean_ms']}ms"
            )
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    main()
