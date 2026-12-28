"""Reusable Playwright observers, viewport checks, API helpers, and screenshot utilities."""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, Response

from config import API_BASE_URL, SCREENSHOT_DIR


@dataclass
class PageDiagnostics:
    page_errors: list[str] = field(default_factory=list)
    console_errors: list[str] = field(default_factory=list)
    bad_responses: list[str] = field(default_factory=list)
    allowed_status_patterns: list[tuple[int, re.Pattern[str]]] = field(default_factory=list)

    def allow_status(self, status: int, url_regex: str) -> None:
        self.allowed_status_patterns.append((status, re.compile(url_regex)))

    def clear_allowlist(self) -> None:
        self.allowed_status_patterns.clear()

    def _is_allowed(self, status: int, url: str) -> bool:
        return any(s == status and pat.search(url) for s, pat in self.allowed_status_patterns)

    def attach(self, page: Page) -> None:
        def on_pageerror(err: Any) -> None:
            self.page_errors.append(str(err))

        def on_console(msg: Any) -> None:
            if msg.type == "error":
                text = msg.text
                # Chromium logs failed HTTP loads as generic console errors; skip when allowlisted.
                if self.allowed_status_patterns and "Failed to load resource" in text:
                    return
                self.console_errors.append(text)

        def on_response(resp: Response) -> None:
            status = resp.status
            if status in (404, 500, 502, 503) and not self._is_allowed(status, resp.url):
                # Ignore favicon noise only if explicitly expected; report everything else honestly.
                self.bad_responses.append(f"{status} {resp.request.method} {resp.url}")

        page.on("pageerror", on_pageerror)
        page.on("console", on_console)
        page.on("response", on_response)

    def reset(self) -> None:
        self.page_errors.clear()
        self.console_errors.clear()
        self.bad_responses.clear()

    def summary(self) -> dict[str, list[str]]:
        return {
            "page_errors": list(self.page_errors),
            "console_errors": list(self.console_errors),
            "bad_responses": list(self.bad_responses),
        }


def check_no_horizontal_overflow(page: Page) -> dict[str, int | bool]:
    metrics = page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const docSw = document.documentElement.scrollWidth;
            const bodySw = document.body ? document.body.scrollWidth : 0;
            const header = document.querySelector('header.site-header');
            let headerOverflow = 0;
            let clippedControls = [];
            if (header) {
                headerOverflow = Math.max(0, header.scrollWidth - vw);
                for (const el of header.querySelectorAll('a, button, select')) {
                    const st = window.getComputedStyle(el);
                    if (st.display === 'none' || st.visibility === 'hidden') continue;
                    const r = el.getBoundingClientRect();
                    if (r.width === 0 || r.height === 0) continue;
                    if (r.right > vw + 1 || r.left < -1) {
                        clippedControls.push({
                            tag: el.tagName,
                            text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
                            left: Math.round(r.left),
                            right: Math.round(r.right),
                            vw
                        });
                    }
                }
            }
            const sw = Math.max(docSw, bodySw);
            return {
                scrollWidth: sw,
                innerWidth: vw,
                overflow: sw - vw,
                headerOverflow,
                clippedControls
            };
        }"""
    )
    return {
        "scrollWidth": int(metrics["scrollWidth"]),
        "innerWidth": int(metrics["innerWidth"]),
        "overflow": int(metrics["overflow"]),
        "headerOverflow": int(metrics["headerOverflow"]),
        "clippedControls": metrics["clippedControls"],
        "ok": (
            int(metrics["scrollWidth"]) <= int(metrics["innerWidth"])
            and int(metrics["headerOverflow"]) <= 1
            and len(metrics["clippedControls"]) == 0
        ),
    }


def save_screenshot(page: Page, filename: str, *, full_page: bool = False) -> Path:
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    if full_page:
        page.evaluate("() => window.scrollTo(0, 0)")
        page.wait_for_timeout(150)
    path = SCREENSHOT_DIR / filename
    page.screenshot(path=str(path), full_page=full_page)
    return path


def api_request(
    method: str,
    path: str,
    *,
    body: dict[str, Any] | None = None,
    token: str | None = None,
    base_url: str = API_BASE_URL,
) -> tuple[int, Any]:
    url = f"{base_url.rstrip('/')}/{path.lstrip('/')}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method.upper())
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            payload = {"raw": raw}
        return exc.code, payload


def wait_for_network_idle(page: Page, timeout_ms: int = 10000) -> None:
    try:
        page.wait_for_load_state("networkidle", timeout=timeout_ms)
    except Exception:
        page.wait_for_load_state("domcontentloaded", timeout=timeout_ms)
