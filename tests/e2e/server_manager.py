"""Lifecycle manager for temporary FastAPI + Next.js production servers."""
from __future__ import annotations

import os
import signal
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from config import (
    API_BASE_URL,
    API_HOST,
    API_PORT,
    BACKEND_DIR,
    DATABASE_URL,
    HEALTH_TIMEOUT_S,
    SEED_PASSWORD,
    WEB_BASE_URL,
    WEB_DIR,
    WEB_HOST,
    WEB_PORT,
)


def _wait_http(url: str, timeout_s: int = HEALTH_TIMEOUT_S) -> None:
    deadline = time.monotonic() + timeout_s
    last_err: Exception | None = None
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=3) as resp:
                if 200 <= resp.status < 400:
                    return
        except (urllib.error.URLError, OSError) as exc:
            last_err = exc
        time.sleep(0.5)
    raise RuntimeError(f"Timed out waiting for {url} after {timeout_s}s: {last_err}")


def _stop_proc(proc: subprocess.Popen[bytes] | None) -> None:
    if proc is None or proc.poll() is not None:
        return
    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
        proc.wait(timeout=8)
    except (ProcessLookupError, subprocess.TimeoutExpired):
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            proc.wait(timeout=5)
        except (ProcessLookupError, subprocess.TimeoutExpired):
            pass


def _backend_python() -> str:
    venv_py = BACKEND_DIR / ".venv" / "bin" / "python"
    if venv_py.exists():
        return str(venv_py)
    return "python3"


def _backend_uvicorn() -> str:
    venv_uv = BACKEND_DIR / ".venv" / "bin" / "uvicorn"
    if venv_uv.exists():
        return str(venv_uv)
    return "uvicorn"


@contextmanager
def running_servers(
    *,
    reuse_existing: bool = False,
    log_dir: Path | None = None,
) -> Iterator[dict[str, str]]:
    """Start FastAPI (PostgreSQL-backed) and Next.js `next start`, stopping both on exit."""
    if reuse_existing:
        _wait_http(f"{API_BASE_URL}/health", timeout_s=10)
        _wait_http(f"{WEB_BASE_URL}/", timeout_s=10)
        yield {"api_url": API_BASE_URL, "web_url": WEB_BASE_URL}
        return

    if not DATABASE_URL:
        raise RuntimeError(
            "E2E_DATABASE_URL (or DATABASE_URL) must point to live PostgreSQL 16."
        )

    tmp_logs = log_dir or Path(tempfile.mkdtemp(prefix="ftw-e2e-logs-"))
    tmp_logs.mkdir(parents=True, exist_ok=True)
    api_log_path = tmp_logs / "api.log"
    web_log_path = tmp_logs / "web.log"

    api_env = os.environ.copy()
    api_env.update(
        {
            "APP_ENV": os.environ.get("E2E_APP_ENV", "development"),
            "DATABASE_URL": DATABASE_URL,
            "SEED_REVIEWER_PASSWORD": SEED_PASSWORD,
            "CORS_ORIGINS": (
                f"http://127.0.0.1:{WEB_PORT},http://localhost:{WEB_PORT}"
            ),
        }
    )

    web_env = os.environ.copy()
    web_env.update(
        {
            "NODE_ENV": "production",
            "NEXT_PUBLIC_API_BASE_URL": API_BASE_URL,
            "PORT": str(WEB_PORT),
            "HOSTNAME": WEB_HOST,
        }
    )

    api_proc: subprocess.Popen[bytes] | None = None
    web_proc: subprocess.Popen[bytes] | None = None

    with api_log_path.open("wb") as api_log, web_log_path.open("wb") as web_log:
        try:
            api_proc = subprocess.Popen(
                [
                    _backend_uvicorn(),
                    "app.main:app",
                    "--host",
                    API_HOST,
                    "--port",
                    str(API_PORT),
                ],
                cwd=str(BACKEND_DIR),
                env=api_env,
                stdout=api_log,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            _wait_http(f"{API_BASE_URL}/health", timeout_s=HEALTH_TIMEOUT_S)

            web_proc = subprocess.Popen(
                [
                    "npx",
                    "next",
                    "start",
                    "-H",
                    WEB_HOST,
                    "-p",
                    str(WEB_PORT),
                ],
                cwd=str(WEB_DIR),
                env=web_env,
                stdout=web_log,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            _wait_http(f"{WEB_BASE_URL}/", timeout_s=HEALTH_TIMEOUT_S)

            yield {
                "api_url": API_BASE_URL,
                "web_url": WEB_BASE_URL,
                "api_log": str(api_log_path),
                "web_log": str(web_log_path),
            }
        except Exception:
            api_tail = api_log_path.read_text(errors="replace")[-2000:] if api_log_path.exists() else ""
            web_tail = web_log_path.read_text(errors="replace")[-2000:] if web_log_path.exists() else ""
            if api_tail:
                print(f"\n--- API LOG TAIL ({api_log_path}) ---\n{api_tail}")
            if web_tail:
                print(f"\n--- WEB LOG TAIL ({web_log_path}) ---\n{web_tail}")
            raise
        finally:
            _stop_proc(web_proc)
            _stop_proc(api_proc)
