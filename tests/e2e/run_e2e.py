"""Farmer-to-World Playwright E2E & Visual QA Runner.

Runs against REAL live FastAPI + PostgreSQL 16 + Next.js production server (`next start`).
Saves authentic screenshots to `/docs/qa-screenshots/` and structured report to
`/tests/e2e/results.json`.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import traceback
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Callable

E2E_DIR = Path(__file__).resolve().parent
if str(E2E_DIR) not in sys.path:
    sys.path.insert(0, str(E2E_DIR))

from playwright.sync_api import Browser, BrowserContext, Page, sync_playwright  # noqa: E402

from config import (  # noqa: E402
    API_BASE_URL,
    PUBLIC_ROUTES,
    SCREENSHOT_DIR,
    SYNTHETIC_ACCOUNTS,
    TIMEOUT_MS,
    VIEWPORT_DESKTOP,
    VIEWPORT_MOBILE_360,
    VIEWPORT_MOBILE_390,
    WEB_BASE_URL,
)
from server_manager import running_servers  # noqa: E402
from test_helpers import (  # noqa: E402
    PageDiagnostics,
    api_request,
    check_no_horizontal_overflow,
    save_screenshot,
    wait_for_network_idle,
)


@dataclass
class JourneyResult:
    name: str
    status: str  # "PASS" | "FAIL"
    duration_s: float
    details: dict[str, Any] = field(default_factory=dict)
    error: str | None = None
    diagnostics: dict[str, list[str]] = field(default_factory=dict)


def _new_context(browser: Browser, viewport: dict[str, int]) -> tuple[BrowserContext, Page, PageDiagnostics]:
    ctx = browser.new_context(viewport=viewport)
    ctx.set_default_timeout(TIMEOUT_MS)
    page = ctx.new_page()
    diag = PageDiagnostics()
    diag.attach(page)
    return ctx, page, diag


def _login_ui(page: Page, email: str, password: str) -> None:
    page.goto(f"{WEB_BASE_URL}/auth/login", wait_until="domcontentloaded")
    wait_for_network_idle(page)
    page.locator("#login-email").fill(email)
    page.locator("#login-password").fill(password)
    page.locator('button[type="submit"]').click()
    page.wait_for_url(lambda url: "/auth/login" not in url, timeout=TIMEOUT_MS)
    wait_for_network_idle(page)


def _logout_ui(page: Page) -> None:
    # Try WorkspaceShell sidebar Sign out or Settings Sign out.
    sign_out_btn = page.get_by_role("button", name=re.compile(r"Sign out", re.I))
    if sign_out_btn.count() == 0 or not sign_out_btn.first.is_visible():
        page.goto(f"{WEB_BASE_URL}/settings", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        sign_out_btn = page.get_by_role("button", name=re.compile(r"Sign out", re.I))
    sign_out_btn.first.click()
    page.wait_for_timeout(800)


def _api_login(email: str, password: str) -> tuple[str, dict[str, Any]]:
    code, data = api_request("POST", "/api/v1/auth/login", body={"email": email, "password": password})
    if code != 200:
        raise AssertionError(f"API login failed for {email}: {code} {data}")
    token = data.get("access_token")
    if not token:
        raise AssertionError(f"Missing access_token in login response: {data}")
    _, me = api_request("GET", "/api/v1/me", token=token)
    return token, me


def _select_workspace_tab(page: Page, label_regex: str) -> None:
    btn = page.locator("aside.workspace-sidebar button").filter(has_text=re.compile(label_regex, re.I))
    if btn.count() == 0 or not btn.first.is_visible():
        btn = page.get_by_role("button", name=re.compile(label_regex, re.I))
    btn.first.click()
    page.wait_for_timeout(400)


def run_public_and_responsive(browser: Browser, screenshots: list[str]) -> dict[str, Any]:
    checked_routes: list[dict[str, Any]] = []
    overflow_checks: list[dict[str, Any]] = []

    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        for route in PUBLIC_ROUTES:
            resp = page.goto(f"{WEB_BASE_URL}{route}", wait_until="domcontentloaded")
            wait_for_network_idle(page)
            status = resp.status if resp else 0
            assert status == 200, f"Route {route} returned HTTP {status}"
            body_text = (page.locator("body").inner_text() or "").strip()
            assert len(body_text) > 40, f"Route {route} rendered unexpectedly empty body"
            ov = check_no_horizontal_overflow(page)
            checked_routes.append({"route": route, "status": status, "desktop_overflow": ov})
            if route == "/":
                save_screenshot(page, "home-desktop.png", full_page=True)
                screenshots.append("home-desktop.png")
            elif route == "/delete-account":
                save_screenshot(page, "delete-account.png", full_page=True)
                screenshots.append("delete-account.png")

        # Catalog search & filter + listing detail route
        page.goto(f"{WEB_BASE_URL}/catalog", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#cat-q").fill("Cavendish")
        page.locator("#cat-q").press("Enter")
        page.wait_for_timeout(700)
        wait_for_network_idle(page)
        save_screenshot(page, "catalog-search.png", full_page=True)
        screenshots.append("catalog-search.png")
        cat_text = page.locator("body").inner_text()
        assert "Cavendish" in cat_text or "Banana" in cat_text, "Catalog search did not display Cavendish/Banana listing"

        listing_link = page.locator('a[href^="/listings/"]').first
        listing_href = None
        if listing_link.count() > 0:
            listing_href = listing_link.get_attribute("href")
            listing_link.click()
            page.wait_for_url(re.compile(r"/listings/"), timeout=TIMEOUT_MS)
            wait_for_network_idle(page)
            assert len((page.locator("body").inner_text() or "").strip()) > 40
            checked_routes.append({"route": listing_href, "status": 200, "desktop_overflow": check_no_horizontal_overflow(page)})

        # Demands detail check if link present
        page.goto(f"{WEB_BASE_URL}/demands", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        demand_link = page.locator('a[href^="/demands/"]').first
        if demand_link.count() > 0:
            d_href = demand_link.get_attribute("href")
            demand_link.click()
            page.wait_for_url(re.compile(r"/demands/"), timeout=TIMEOUT_MS)
            wait_for_network_idle(page)
            checked_routes.append({"route": d_href, "status": 200, "desktop_overflow": check_no_horizontal_overflow(page)})

        # Static preserved Play Store HTML rewrites
        for static_html in ["/privacy.html", "/terms.html", "/support.html", "/delete-account.html"]:
            resp = page.goto(f"{WEB_BASE_URL}{static_html}", wait_until="domcontentloaded")
            assert resp is not None and resp.status == 200, f"Preserved {static_html} returned {resp.status if resp else 0}"

        # Arabic RTL toggle check
        page.goto(f"{WEB_BASE_URL}/", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#locale-switcher").select_option("ar")
        page.wait_for_timeout(400)
        html_dir = page.evaluate("() => document.documentElement.getAttribute('dir')")
        assert html_dir == "rtl", f"Expected html dir='rtl' after switching to AR, got {html_dir!r}"
        rtl_ov = check_no_horizontal_overflow(page)
        assert rtl_ov["ok"], f"Horizontal overflow in Arabic RTL desktop mode: {rtl_ov}"
        save_screenshot(page, "home-rtl-ar.png")
        screenshots.append("home-rtl-ar.png")
        page.locator("#locale-switcher").select_option("en")
        page.wait_for_timeout(200)
        html_dir_en = page.evaluate("() => document.documentElement.getAttribute('dir')")
        assert html_dir_en in ("ltr", None, ""), f"Expected LTR after switching back to EN, got {html_dir_en!r}"

        # Mobile 390x844 and 360x800 overflow checks
        for vp_name, vp in [("390x844", VIEWPORT_MOBILE_390), ("360x800", VIEWPORT_MOBILE_360)]:
            m_ctx, m_page, m_diag = _new_context(browser, vp)
            try:
                for route in ["/", "/catalog", "/demands", "/suppliers", "/lanes/in-ae", "/delete-account", "/intelligence"]:
                    m_page.goto(f"{WEB_BASE_URL}{route}", wait_until="domcontentloaded")
                    wait_for_network_idle(m_page)
                    ov = check_no_horizontal_overflow(m_page)
                    overflow_checks.append({"viewport": vp_name, "route": route, **ov})
                    if vp_name == "390x844" and route == "/":
                        save_screenshot(m_page, "home-mobile-390.png", full_page=True)
                        screenshots.append("home-mobile-390.png")
                assert not m_diag.page_errors, f"Mobile {vp_name} page errors: {m_diag.page_errors}"
                assert not m_diag.bad_responses, f"Mobile {vp_name} bad responses: {m_diag.bad_responses}"
            finally:
                m_ctx.close()

        assert not diag.page_errors, f"Desktop public page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Desktop public bad responses: {diag.bad_responses}"
        bad_ov = [c for c in overflow_checks if not c["ok"]]
        assert not bad_ov, f"Horizontal overflow detected on mobile routes: {bad_ov}"

        return {
            "routes_checked": len(checked_routes),
            "overflow_checks": overflow_checks,
            "listing_detail_checked": listing_href,
            "rtl_dir_verified": html_dir,
            "diagnostics": diag.summary(),
        }
    finally:
        ctx.close()


def run_auth_flows(browser: Browser, run_id: str) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        # 1. Invalid login error state
        diag.allow_status(401, r"/api/v1/auth/login")
        page.goto(f"{WEB_BASE_URL}/auth/login", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#login-email").fill("wrong.user@example.com")
        page.locator("#login-password").fill("WrongPassword123!")
        page.locator('button[type="submit"]').click()
        page.wait_for_timeout(1200)
        err_text = page.locator("body").inner_text()
        assert re.search(r"invalid|incorrect|failed|error|unauthorized", err_text, re.I), (
            "Expected visible error message on invalid login"
        )
        diag.clear_allowlist()

        # 2. Register new farmer
        email = f"e2e.farmer.{run_id}@example.com"
        initial_pw = "E2eTestPass!2026"
        reset_pw = "E2eResetPass!2026"
        page.goto(f"{WEB_BASE_URL}/auth/register", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#reg-name").fill(f"E2E Farmer {run_id}")
        if page.locator("#reg-org").count() > 0:
            page.locator("#reg-org").fill(f"E2E Farm Org {run_id}")
        page.locator("#reg-email").fill(email)
        page.locator("#reg-country").fill("IN")
        page.locator("#reg-password").fill(initial_pw)
        page.locator('button[type="submit"]').click()
        page.wait_for_url(lambda u: "/auth/register" not in u, timeout=TIMEOUT_MS)
        wait_for_network_idle(page)

        # 3. Logout
        _logout_ui(page)

        # 4. Login with newly registered farmer, then logout
        _login_ui(page, email, initial_pw)
        _logout_ui(page)

        # 5. Forgot password -> dev token (local_dev_no_smtp)
        page.goto(f"{WEB_BASE_URL}/auth/forgot-password", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#fp-email").fill(email)
        page.locator('button[type="submit"]').click()
        page.wait_for_timeout(1000)
        fp_text = page.locator("body").inner_text()
        assert "local_dev_no_smtp" in fp_text or "dev" in fp_text.lower(), (
            "Forgot password did not disclose local dev adapter"
        )
        # Obtain dev_token cleanly via visible DOM or code block; fallback to API check if masked in UI
        dev_token = None
        code_els = page.locator("code, pre")
        for i in range(code_els.count()):
            txt = (code_els.nth(i).inner_text() or "").strip()
            if len(txt) >= 16 and "local_dev_no_smtp" not in txt and " " not in txt:
                dev_token = txt
                break
        if not dev_token:
            c, fp_res = api_request("POST", "/api/v1/auth/forgot-password", body={"email": email})
            assert c == 200 and fp_res.get("dev_token"), f"Expected dev_token from local dev adapter: {c} {fp_res}"
            dev_token = fp_res["dev_token"]

        # 6. Reset password via UI
        page.goto(f"{WEB_BASE_URL}/auth/reset-password", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#rst-token").fill(dev_token)
        page.locator("#rst-pass").fill(reset_pw)
        page.locator('button[type="submit"]').click()
        page.wait_for_timeout(1200)
        rst_text = page.locator("body").inner_text()
        assert re.search(r"reset|updated|success", rst_text, re.I), (
            f"Expected password reset confirmation, got: {rst_text[:300]}"
        )

        # 7. Login with reset password
        _login_ui(page, email, reset_pw)

        assert not diag.page_errors, f"Auth flow page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Auth flow bad responses: {diag.bad_responses}"
        return {"registered_email": email, "password_reset_verified": True, "diagnostics": diag.summary()}
    finally:
        ctx.close()


def run_farmer_journey(browser: Browser, run_id: str, screenshots: list[str]) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        acct = SYNTHETIC_ACCOUNTS["farmer"]
        _login_ui(page, acct.email, acct.password)
        page.goto(f"{WEB_BASE_URL}/farmer", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        farm_name = f"E2E Jalgaon Plot {run_id}"
        _select_workspace_tab(page, r"^Farms$")
        page.locator("#fm-name").fill(farm_name)
        page.locator("#fm-state").fill("Maharashtra")
        page.locator("#fm-district").fill("Jalgaon")
        page.locator("#fm-area").fill("3.5")
        page.locator("#fm-crops").fill("G9 Cavendish Banana")
        page.get_by_role("button", name=re.compile(r"^Add Farm$", re.I)).click()
        page.wait_for_timeout(1000)

        # Create crop lot
        lot_variety = f"G9-E2E-{run_id}"
        _select_workspace_tab(page, r"Add Crop Lot")
        page.locator("#lt-crop").fill("Banana")
        page.locator("#lt-var").fill(lot_variety)
        page.locator("#lt-grade").fill("Export Grade A")
        page.locator("#lt-qty").fill("6")
        page.locator("#lt-price").fill("29000")
        page.locator("#lt-reg").fill("Jalgaon, Maharashtra")
        page.get_by_role("button", name=re.compile(r"Save Crop Lot", re.I)).click()
        page.wait_for_timeout(1200)

        # Reload to verify real PostgreSQL persistence!
        page.reload(wait_until="domcontentloaded")
        wait_for_network_idle(page)
        _select_workspace_tab(page, r"^Farms$")
        page.wait_for_timeout(500)
        assert farm_name in page.locator("body").inner_text(), f"Farm {farm_name} did not persist after reload"

        _select_workspace_tab(page, r"Live Inventory")
        page.wait_for_timeout(500)
        inv_text = page.locator("body").inner_text()
        assert lot_variety in inv_text, f"Crop lot {lot_variety} did not persist after reload"

        _select_workspace_tab(page, r"Matching RFQs")
        page.wait_for_timeout(500)
        match_btn = page.locator("button").filter(has_text=re.compile(r"Banana|Cavendish", re.I))
        if match_btn.count() > 0:
            match_btn.first.click()
            page.wait_for_timeout(800)

        _select_workspace_tab(page, r"^Dashboard$")
        page.wait_for_timeout(500)
        save_screenshot(page, "farmer-dashboard.png", full_page=True)
        screenshots.append("farmer-dashboard.png")

        # Mobile 390px check
        page.set_viewport_size(VIEWPORT_MOBILE_390)
        page.wait_for_timeout(300)
        ov_390 = check_no_horizontal_overflow(page)
        assert ov_390["ok"], f"Farmer dashboard overflow at 390px: {ov_390}"

        assert not diag.page_errors, f"Farmer page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Farmer bad responses: {diag.bad_responses}"
        return {"farm_name": farm_name, "lot_variety": lot_variety, "mobile_390_overflow": ov_390, "diagnostics": diag.summary()}
    finally:
        ctx.close()


def run_fpo_journey(browser: Browser, screenshots: list[str]) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        acct = SYNTHETIC_ACCOUNTS["fpo"]
        _login_ui(page, acct.email, acct.password)
        page.goto(f"{WEB_BASE_URL}/fpo", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        _select_workspace_tab(page, r"^Members$")
        page.wait_for_timeout(500)
        members_text = page.locator("body").inner_text()
        assert "Member" in members_text, "FPO Members tab missing content"

        _select_workspace_tab(page, r"Aggregated Catalog")
        page.wait_for_timeout(600)
        pool_text = page.locator("body").inner_text()
        assert "20" in pool_text and re.search(r"G9|Cavendish|Banana", pool_text, re.I), (
            f"Expected seeded 20 MT G9 Cavendish pooled lot on FPO Aggregated Catalog"
        )
        save_screenshot(page, "fpo-pooling.png", full_page=True)
        screenshots.append("fpo-pooling.png")

        _select_workspace_tab(page, r"Member Ledger")
        page.wait_for_timeout(500)
        ledger_text = page.locator("body").inner_text()
        assert re.search(r"ledger|settlement|135,000|140,000|INR|reconciliation|no ", ledger_text, re.I)

        page.set_viewport_size(VIEWPORT_MOBILE_390)
        page.wait_for_timeout(300)
        ov_390 = check_no_horizontal_overflow(page)
        assert ov_390["ok"], f"FPO overflow at 390px: {ov_390}"

        assert not diag.page_errors, f"FPO page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"FPO bad responses: {diag.bad_responses}"
        return {"pooled_20mt_verified": True, "mobile_390_overflow": ov_390, "diagnostics": diag.summary()}
    finally:
        ctx.close()


def run_buyer_journey(browser: Browser, run_id: str, screenshots: list[str]) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        buyer_acct = SYNTHETIC_ACCOUNTS["buyer"]
        farmer_acct = SYNTHETIC_ACCOUNTS["farmer"]
        mod_acct = SYNTHETIC_ACCOUNTS["moderator"]

        _login_ui(page, buyer_acct.email, buyer_acct.password)
        page.goto(f"{WEB_BASE_URL}/buyer", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        rfq_title = f"E2E 10 MT G9 Banana {run_id}"
        _select_workspace_tab(page, r"Post RFQ")
        page.locator("#br-title").fill(rfq_title)
        page.locator("#br-crop").fill("Banana")
        page.locator("#br-qty").fill("10")
        page.locator("#br-grade").fill("Export Grade A")
        page.locator("#br-dest").fill("AE")
        page.locator("#br-price").fill("360")
        page.locator("#br-desc").fill(f"E2E automated test RFQ {run_id} (synthetic).")
        page.get_by_role("button", name=re.compile(r"Publish RFQ", re.I)).click()
        page.wait_for_timeout(1200)

        # Retrieve buyer token, find new RFQ, approve via moderator API if pending, and submit a farmer quote so UI compares & accepts once.
        buyer_token, buyer_me = _api_login(buyer_acct.email, buyer_acct.password)
        farmer_token, farmer_me = _api_login(farmer_acct.email, farmer_acct.password)
        mod_token, _ = _api_login(mod_acct.email, mod_acct.password)

        code, rfqs_payload = api_request("GET", "/api/v1/rfqs?mine=true&limit=100", token=buyer_token)
        if code != 200:
            code, rfqs_payload = api_request("GET", "/api/v1/rfqs?limit=100", token=buyer_token)
        rfqs = rfqs_payload.get("items", []) if isinstance(rfqs_payload, dict) else (rfqs_payload or [])
        target_rfq = next((r for r in rfqs if rfq_title in str(r.get("title", ""))), None)
        assert target_rfq is not None, f"Newly posted RFQ '{rfq_title}' not found via API (code={code})"
        rfq_id = target_rfq["id"]

        if target_rfq.get("moderation_status") != "approved":
            api_request(
                "POST",
                f"/api/v1/admin/rfqs/{rfq_id}/decision",
                body={"decision": "approved", "notes": "E2E auto-approval"},
                token=mod_token,
            )

        # Find farmer org & create a submitted quote on the RFQ
        farmer_orgs = farmer_me.get("organizations") or []
        farmer_org_id = (
            (farmer_orgs[0].get("organization_id") or farmer_orgs[0].get("id"))
            if farmer_orgs
            else None
        )
        assert farmer_org_id, f"Farmer has no organization in /api/v1/me: {farmer_me}"
        q_code, q_res = api_request(
            "POST",
            "/api/v1/quotes",
            body={
                "rfq_id": rfq_id,
                "seller_organization_id": farmer_org_id,
                "quantity": 10,
                "unit": "mt",
                "unit_price": 345,
                "currency_code": "USD",
                "incoterm": "FOB",
                "notes": f"E2E deterministic quote {run_id}",
            },
            token=farmer_token,
        )
        if q_code not in (200, 201):
            raise AssertionError(f"Could not create test quote: {q_code} {q_res}")

        # Reload buyer workspace to check Matches, Quotes & Compare, Accept Quote once, Procurement History (is_escrow: false)
        page.goto(f"{WEB_BASE_URL}/buyer", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        _select_workspace_tab(page, r"^Matches$")
        page.wait_for_timeout(500)
        rfq_match_btn = page.locator("button.tab-btn").filter(has_text=re.compile(re.escape(rfq_title[:18]), re.I))
        if rfq_match_btn.count() > 0:
            rfq_match_btn.first.click()
            page.wait_for_timeout(900)

        _select_workspace_tab(page, r"Quotes & Compare")
        page.wait_for_timeout(600)
        accept_btns = page.get_by_role("button", name=re.compile(r"Accept Quote", re.I))
        accepted_via_ui = False
        if accept_btns.count() > 0:
            accept_btns.first.click()
            page.wait_for_timeout(1500)
            accepted_via_ui = True
            body_after = page.locator("body").inner_text()
            assert "is_escrow: false" in body_after or "FTW-" in body_after or "accepted" in body_after.lower()
        assert accepted_via_ui, "Expected Accept Quote button to be present and clickable in Buyer Quotes & Compare tab"
        save_screenshot(page, "buyer-rfq-quotes.png", full_page=True)
        screenshots.append("buyer-rfq-quotes.png")

        _select_workspace_tab(page, r"Procurement History")
        page.wait_for_timeout(500)
        hist_text = page.locator("body").inner_text()
        assert "FTW-" in hist_text, "Expected order record in Buyer Procurement History"
        assert re.search(r"escrow|No escrow|false", hist_text, re.I), "Expected non-escrow notice in Procurement History"

        page.set_viewport_size(VIEWPORT_MOBILE_390)
        page.wait_for_timeout(300)
        ov_390 = check_no_horizontal_overflow(page)
        assert ov_390["ok"], f"Buyer workspace overflow at 390px: {ov_390}"

        assert not diag.page_errors, f"Buyer page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Buyer bad responses: {diag.bad_responses}"
        return {
            "rfq_title": rfq_title,
            "rfq_id": rfq_id,
            "accepted_quote_via_ui": accepted_via_ui,
            "mobile_390_overflow": ov_390,
            "diagnostics": diag.summary(),
        }
    finally:
        ctx.close()


def run_shared_trade_journey(browser: Browser, run_id: str, screenshots: list[str]) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        buyer_acct = SYNTHETIC_ACCOUNTS["buyer"]
        farmer_acct = SYNTHETIC_ACCOUNTS["farmer"]
        buyer_token, buyer_me = _api_login(buyer_acct.email, buyer_acct.password)
        _, farmer_me = _api_login(farmer_acct.email, farmer_acct.password)

        # Ensure a conversation exists between buyer and farmer
        c_code, convs = api_request("GET", "/api/v1/conversations", token=buyer_token)
        if c_code == 200 and isinstance(convs, list) and len(convs) == 0:
            cv_code, cv_res = api_request(
                "POST",
                "/api/v1/conversations",
                body={
                    "subject": f"E2E G9 Shipment Thread {run_id}",
                    "participant_user_id": farmer_me["id"],
                },
                token=buyer_token,
            )
            assert cv_code in (200, 201), f"Could not create conversation: {cv_code} {cv_res}"

        _login_ui(page, buyer_acct.email, buyer_acct.password)
        page.goto(f"{WEB_BASE_URL}/trade", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        msg_sent = False
        msg_box = page.locator("#msg-body")
        if msg_box.count() == 0 or not msg_box.is_visible():
            thread_btn = page.locator("main button, .card button").filter(has_text=re.compile(r"E2E|Thread|Synthetic|G9", re.I))
            if thread_btn.count() > 0:
                thread_btn.first.click()
                page.wait_for_timeout(500)
        if msg_box.count() > 0 and msg_box.is_visible():
            msg_text = f"E2E trade check {run_id}: confirming carton specs."
            msg_box.fill(msg_text)
            page.locator('form button[type="submit"]').first.click()
            page.wait_for_timeout(1200)
            msg_sent = msg_text in page.locator("body").inner_text()
        assert msg_sent, "Expected message sent inside /trade conversation thread"

        # Shipment milestone
        _select_workspace_tab(page, r"Shipment Milestones")
        page.wait_for_timeout(500)
        milestone_saved = False
        if page.locator("#sh-ord").count() > 0 and page.locator("#sh-ord option").count() > 0:
            ms_name = f"E2E Packhouse Pre-cool {run_id}"
            page.locator("#sh-ms").fill(ms_name)
            page.locator("#sh-loc").fill("Jalgaon, IN")
            page.locator("#sh-note").fill("Manual milestone logged via E2E (not live GPS).")
            page.get_by_role("button", name=re.compile(r"Record Milestone", re.I)).click()
            page.wait_for_timeout(1200)
            milestone_saved = ms_name in page.locator("body").inner_text()

        # Dispute record
        _select_workspace_tab(page, r"^Disputes$")
        page.wait_for_timeout(500)
        dispute_saved = False
        if page.locator("#dp-ord").count() > 0 and page.locator("#dp-ord option").count() > 0:
            dp_desc = f"E2E test quality query {run_id} (synthetic)."
            page.locator("#dp-desc").fill(dp_desc)
            page.get_by_role("button", name=re.compile(r"Submit Dispute Record", re.I)).click()
            page.wait_for_timeout(1200)
            dispute_saved = dp_desc in page.locator("body").inner_text()

        # Notifications tab
        _select_workspace_tab(page, r"Notifications")
        page.wait_for_timeout(600)
        notif_text = page.locator("body").inner_text()
        assert len(notif_text) > 40
        save_screenshot(page, "trade-workspace.png", full_page=True)
        screenshots.append("trade-workspace.png")

        assert not diag.page_errors, f"Trade page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Trade bad responses: {diag.bad_responses}"
        return {
            "message_sent": msg_sent,
            "milestone_saved": milestone_saved,
            "dispute_saved": dispute_saved,
            "diagnostics": diag.summary(),
        }
    finally:
        ctx.close()


def run_intelligence_journey(browser: Browser, screenshots: list[str]) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        buyer_acct = SYNTHETIC_ACCOUNTS["buyer"]
        _login_ui(page, buyer_acct.email, buyer_acct.password)
        page.goto(f"{WEB_BASE_URL}/intelligence", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        # 1. Landed-Cost Estimator
        page.locator("#lc-qty").fill("20")
        page.locator("#lc-fob").fill("340")
        page.locator("#lc-fr").fill("1800")
        page.locator("#lc-ins").fill("120")
        page.locator("#lc-pk").fill("450")
        page.locator("#lc-insp").fill("150")
        page.locator("#lc-port").fill("300")
        page.locator("#lc-duty").fill("0")
        page.locator('form button[type="submit"]').first.click()
        page.wait_for_timeout(1000)
        lc_text = page.locator("body").inner_text()
        assert re.search(r"no paid ai api|paid_api_required|deterministic-local", lc_text, re.I), (
            "Intelligence missing deterministic / no paid AI API disclosure"
        )
        assert re.search(r"review required|human review|human_review_required", lc_text, re.I), (
            "Intelligence missing human review disclosure"
        )
        save_screenshot(page, "intelligence-landed-cost.png", full_page=True)
        screenshots.append("intelligence-landed-cost.png")

        # 2. Compliance Checklist
        _select_workspace_tab(page, r"Compliance Checklist")
        page.wait_for_timeout(300)
        page.locator("#cp-crop").fill("Banana")
        page.locator("#cp-orig").fill("IN")
        page.locator("#cp-dest").fill("AE")
        page.locator('form button[type="submit"]').first.click()
        page.wait_for_timeout(900)
        cp_text = page.locator("body").inner_text()
        assert re.search(r"phyto|certificate|checklist|APEDA|compliance", cp_text, re.I)

        # 3. Crop Draft
        _select_workspace_tab(page, r"Crop Draft")
        page.wait_for_timeout(300)
        page.locator("#cd-txt").fill("20 MT G9 Cavendish banana export grade A from Jalgaon Maharashtra")
        page.locator('form button[type="submit"]').first.click()
        page.wait_for_timeout(900)
        cd_text = page.locator("body").inner_text()
        assert re.search(r"banana|cavendish|draft|deterministic", cd_text, re.I)

        page.set_viewport_size(VIEWPORT_MOBILE_390)
        page.wait_for_timeout(300)
        ov_390 = check_no_horizontal_overflow(page)
        assert ov_390["ok"], f"Intelligence overflow at 390px: {ov_390}"

        assert not diag.page_errors, f"Intelligence page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Intelligence bad responses: {diag.bad_responses}"
        return {"no_paid_ai_verified": True, "human_review_verified": True, "mobile_390_overflow": ov_390, "diagnostics": diag.summary()}
    finally:
        ctx.close()


def run_admin_journey(browser: Browser, screenshots: list[str]) -> dict[str, Any]:
    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        acct = SYNTHETIC_ACCOUNTS["admin"]
        _login_ui(page, acct.email, acct.password)
        page.goto(f"{WEB_BASE_URL}/admin", wait_until="domcontentloaded")
        wait_for_network_idle(page)

        _select_workspace_tab(page, r"Moderation Queue")
        page.wait_for_timeout(600)
        mod_text = page.locator("body").inner_text()
        assert "Pending Listings" in mod_text and "Pending Buyer RFQs" in mod_text
        save_screenshot(page, "admin-moderation.png", full_page=True)
        screenshots.append("admin-moderation.png")

        _select_workspace_tab(page, r"Source Registry")
        page.wait_for_timeout(500)
        src_text = page.locator("body").inner_text()
        assert re.search(r"APEDA|SFAC|DGFT|FAOSTAT|UN Comtrade", src_text, re.I), (
            "Source Registry missing official reference sources"
        )

        _select_workspace_tab(page, r"Audit Logs")
        page.wait_for_timeout(500)
        audit_text = page.locator("body").inner_text()
        assert "Audit Logs" in audit_text

        page.set_viewport_size(VIEWPORT_MOBILE_390)
        page.wait_for_timeout(300)
        ov_390 = check_no_horizontal_overflow(page)
        assert ov_390["ok"], f"Admin overflow at 390px: {ov_390}"

        assert not diag.page_errors, f"Admin page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Admin bad responses: {diag.bad_responses}"
        return {"source_registry_verified": True, "audit_logs_verified": True, "mobile_390_overflow": ov_390, "diagnostics": diag.summary()}
    finally:
        ctx.close()


def _totp_code(secret_b32: str, *, for_time: float | None = None) -> str:
    """Pure stdlib RFC 6238 6-digit TOTP generator for MFA E2E test."""
    import base64
    import hashlib
    import hmac
    import struct

    padded = secret_b32.strip().replace(" ", "").upper()
    padded += "=" * ((8 - len(padded) % 8) % 8)
    key = base64.b32decode(padded)
    counter = int((for_time if for_time is not None else time.time()) // 30)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF) % 1_000_000
    return f"{code_int:06d}"


def run_stage3_features_journey(browser: Browser, run_id: str, screenshots: list[str]) -> dict[str, Any]:
    import tempfile

    ctx, page, diag = _new_context(browser, VIEWPORT_DESKTOP)
    try:
        # 1. /categories -> HS codes & catalog links
        page.goto(f"{WEB_BASE_URL}/categories", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        cat_txt = page.locator("body").inner_text()
        assert re.search(r"0803|Fresh Fruits|Grains", cat_txt, re.I), "Categories page missing seeded categories/HS codes"
        cat_ov = check_no_horizontal_overflow(page)
        assert cat_ov["ok"], f"/categories desktop overflow: {cat_ov}"

        # 2. /suppliers -> /suppliers/[id]
        page.goto(f"{WEB_BASE_URL}/suppliers", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        sup_link = page.locator('a[href^="/suppliers/"]').first
        assert sup_link.count() > 0, "Expected at least one supplier storefront link on /suppliers"
        sup_href = sup_link.get_attribute("href")
        sup_link.click()
        page.wait_for_url(re.compile(r"/suppliers/.+"), timeout=TIMEOUT_MS)
        wait_for_network_idle(page)
        assert len((page.locator("body").inner_text() or "").strip()) > 60
        sup_ov = check_no_horizontal_overflow(page)
        assert sup_ov["ok"], f"{sup_href} desktop overflow: {sup_ov}"

        # 3. /partners tabs + 390px check
        buyer_acct = SYNTHETIC_ACCOUNTS["buyer"]
        _login_ui(page, buyer_acct.email, buyer_acct.password)
        page.goto(f"{WEB_BASE_URL}/partners", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        for tab_re in [r"Freight Requests", r"Warehouse", r"Lab & Inspections", r"Service Profile"]:
            _select_workspace_tab(page, tab_re)
            page.wait_for_timeout(200)
        page.set_viewport_size(VIEWPORT_MOBILE_390)
        page.wait_for_timeout(250)
        partners_ov_390 = check_no_horizontal_overflow(page)
        assert partners_ov_390["ok"], f"/partners 390px overflow: {partners_ov_390}"
        page.set_viewport_size(VIEWPORT_DESKTOP)

        # 4. Buyer Saved Searches persistence across reload
        page.goto(f"{WEB_BASE_URL}/buyer", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        ss_label = f"E2E G9 Alert {run_id}"
        _select_workspace_tab(page, r"Saved Searches")
        page.wait_for_timeout(400)
        page.locator("#ss-name").fill(ss_label)
        page.locator("#ss-q").fill("Cavendish")
        page.get_by_role("button", name=re.compile(r"^Save Search$", re.I)).click()
        page.wait_for_timeout(1000)
        page.reload(wait_until="domcontentloaded")
        wait_for_network_idle(page)
        _select_workspace_tab(page, r"Saved Searches")
        page.wait_for_timeout(500)
        assert ss_label in page.locator("body").inner_text(), f"Saved search {ss_label} did not persist"

        # 5. Document Vault real PNG binary upload & SHA-256 preview (/trade -> Documents)
        valid_png_bytes = (
            b"\x89PNG\r\n\x1a\n"
            b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
            b"\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0"
            b"\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
            tf.write(valid_png_bytes)
            tmp_png = tf.name

        page.goto(f"{WEB_BASE_URL}/trade", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        _select_workspace_tab(page, r"^Documents$")
        page.wait_for_timeout(500)
        page.locator("#dv-dt").fill(f"e2e_packhouse_{run_id}")
        page.locator("#dv-file").set_input_files(tmp_png)
        page.get_by_role("button", name=re.compile(r"Upload Document", re.I)).click()
        page.wait_for_timeout(1500)
        doc_txt = page.locator("body").inner_text()
        assert "unverified_user_upload" in doc_txt or "SHA-256" in doc_txt, "Document upload confirmation missing"
        assert page.get_by_role("button", name=re.compile(r"Download", re.I)).count() > 0, "Download button missing after upload"
        save_screenshot(page, "document-vault.png", full_page=True)
        screenshots.append("document-vault.png")
        Path(tmp_png).unlink(missing_ok=True)

        # 6. Farmer Assisted Draft (never auto-publishes) & Collection Schedule
        _logout_ui(page)
        farmer_acct = SYNTHETIC_ACCOUNTS["farmer"]
        _login_ui(page, farmer_acct.email, farmer_acct.password)
        page.goto(f"{WEB_BASE_URL}/farmer", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        _select_workspace_tab(page, r"Assisted Draft")
        page.wait_for_timeout(300)
        page.locator("#ad-text").fill("5 MT G9 Cavendish banana grade A Jalgaon")
        page.locator('form button[type="submit"]').first.click()
        page.wait_for_timeout(900)
        ad_txt = page.locator("body").inner_text()
        assert re.search(r"review|draft|never|banana|cavendish", ad_txt, re.I), "Assisted Draft did not render deterministic draft"
        _select_workspace_tab(page, r"Collection Schedule")
        page.wait_for_timeout(400)

        # 7. FPO Double-Opt-In Invite (neutral response)
        _logout_ui(page)
        fpo_acct = SYNTHETIC_ACCOUNTS["fpo"]
        _login_ui(page, fpo_acct.email, fpo_acct.password)
        page.goto(f"{WEB_BASE_URL}/fpo", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        _select_workspace_tab(page, r"^Members$")
        page.wait_for_timeout(400)
        invite_email = f"e2e.invite.{run_id}@example.com"
        page.locator("#fpo-inv-email").fill(invite_email)
        page.locator('form button[type="submit"]').first.click()
        page.wait_for_timeout(1000)
        fpo_txt = page.locator("body").inner_text()
        assert re.search(r"invite|processed|local_dev_no_smtp|token", fpo_txt, re.I), "FPO invite did not show neutral response"

        # 8. RFC 6238 TOTP MFA full setup -> verify -> disable cycle on a fresh user (leaves seeded users clean)
        _logout_ui(page)
        mfa_email = f"e2e.mfa.{run_id}@example.com"
        mfa_pw = "E2eMfaPass!2026"
        page.goto(f"{WEB_BASE_URL}/auth/register", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        page.locator("#reg-name").fill(f"E2E MFA {run_id}")
        page.locator("#reg-org").fill(f"E2E MFA Org {run_id}")
        page.locator("#reg-email").fill(mfa_email)
        page.locator("#reg-country").fill("IN")
        page.locator("#reg-password").fill(mfa_pw)
        page.locator('button[type="submit"]').click()
        page.wait_for_url(lambda u: "/auth/register" not in u, timeout=TIMEOUT_MS)
        wait_for_network_idle(page)

        page.goto(f"{WEB_BASE_URL}/settings", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        setup_btn = page.get_by_role("button", name=re.compile(r"Enable|Set ?up|Start.*MFA|Configure", re.I))
        setup_btn.first.click()
        page.wait_for_timeout(900)
        # Extract base32 secret from <code>
        secret = None
        codes = page.locator("code")
        for i in range(codes.count()):
            txt = (codes.nth(i).inner_text() or "").strip()
            if re.fullmatch(r"[A-Z2-7]{16,64}", txt):
                secret = txt
                break
        assert secret is not None, "TOTP setup did not display base32 secret"
        totp = _totp_code(secret)
        verify_input = page.locator('input[inputmode="numeric"], input[maxlength="6"]').first
        verify_input.fill(totp)
        page.get_by_role("button", name=re.compile(r"^Verify$", re.I)).click()
        page.wait_for_timeout(1200)
        mfa_on_txt = page.locator("body").inner_text()
        assert re.search(r"enabled|active|Disable MFA", mfa_on_txt, re.I), "TOTP MFA was not enabled after valid code"
        save_screenshot(page, "settings-mfa-invites.png", full_page=True)
        screenshots.append("settings-mfa-invites.png")

        # Disable MFA cleanly
        page.locator("#mfa-dis-code").fill(_totp_code(secret))
        page.get_by_role("button", name=re.compile(r"Disable MFA", re.I)).click()
        page.wait_for_timeout(1000)
        assert re.search(r"disabled", page.locator("body").inner_text(), re.I), "TOTP MFA did not disable"

        # 9. Admin Live Integration Status + Expanded Tabs
        _logout_ui(page)
        admin_acct = SYNTHETIC_ACCOUNTS["admin"]
        _login_ui(page, admin_acct.email, admin_acct.password)
        page.goto(f"{WEB_BASE_URL}/admin", wait_until="domcontentloaded")
        wait_for_network_idle(page)
        _select_workspace_tab(page, r"Integration Status")
        page.wait_for_timeout(800)
        int_txt = page.locator("body").inner_text()
        assert re.search(r"local_dev_no_smtp|smtp", int_txt, re.I), "Admin Integration Status missing email backend status"
        assert re.search(r"deterministic-local", int_txt, re.I), "Admin Integration Status missing AI status"
        assert re.search(r"disabled_no_escrow|escrow", int_txt, re.I), "Admin Integration Status missing payments/escrow status"
        save_screenshot(page, "admin-integration-status.png", full_page=True)
        screenshots.append("admin-integration-status.png")
        for tab_re in [r"Users & Orgs", r"Compliance Rules", r"Analytics"]:
            _select_workspace_tab(page, tab_re)
            page.wait_for_timeout(300)

        assert not diag.page_errors, f"Stage 3 page errors: {diag.page_errors}"
        assert not diag.bad_responses, f"Stage 3 bad responses: {diag.bad_responses}"
        return {
            "categories_verified": True,
            "supplier_storefront": sup_href,
            "partners_390_overflow": partners_ov_390,
            "saved_search_persisted": ss_label,
            "document_uploaded_png": True,
            "fpo_invite_processed": True,
            "mfa_setup_verify_disable": True,
            "admin_integration_status_verified": True,
            "diagnostics": diag.summary(),
        }
    finally:
        ctx.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Farmer-to-World Playwright E2E suite.")
    parser.add_argument("--reuse-servers", action="store_true", help="Reuse already running FastAPI & Next.js servers.")
    args = parser.parse_args()

    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    run_id = str(int(time.time()))[-6:]
    results: list[JourneyResult] = []
    screenshots: list[str] = []

    with running_servers(reuse_existing=args.reuse_servers) as srv:
        print(f"Servers ready: API={srv['api_url']} WEB={srv['web_url']}")
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                journeys: list[tuple[str, Callable[[], dict[str, Any]]]] = [
                    ("public_marketplace_responsive_rtl", lambda: run_public_and_responsive(browser, screenshots)),
                    ("auth_flows", lambda: run_auth_flows(browser, run_id)),
                    ("farmer_journey", lambda: run_farmer_journey(browser, run_id, screenshots)),
                    ("fpo_journey", lambda: run_fpo_journey(browser, screenshots)),
                    ("buyer_journey", lambda: run_buyer_journey(browser, run_id, screenshots)),
                    ("shared_trade_journey", lambda: run_shared_trade_journey(browser, run_id, screenshots)),
                    ("intelligence_journey", lambda: run_intelligence_journey(browser, screenshots)),
                    ("admin_moderation_journey", lambda: run_admin_journey(browser, screenshots)),
                    ("stage3_features_journey", lambda: run_stage3_features_journey(browser, run_id, screenshots)),
                ]
                for name, fn in journeys:
                    t0 = time.monotonic()
                    try:
                        details = fn()
                        diag = details.pop("diagnostics", {})
                        results.append(JourneyResult(name=name, status="PASS", duration_s=round(time.monotonic() - t0, 2), details=details, diagnostics=diag))
                        print(f"[PASS] {name} ({results[-1].duration_s}s)")
                    except Exception as exc:
                        tb = traceback.format_exc()
                        results.append(JourneyResult(name=name, status="FAIL", duration_s=round(time.monotonic() - t0, 2), error=f"{exc}\n{tb}"))
                        print(f"[FAIL] {name} ({results[-1].duration_s}s): {exc}")
            finally:
                browser.close()

    passed = sum(1 for r in results if r.status == "PASS")
    failed = sum(1 for r in results if r.status == "FAIL")
    report = {
        "run_id": run_id,
        "api_url": API_BASE_URL,
        "web_url": WEB_BASE_URL,
        "passed": passed,
        "failed": failed,
        "screenshots": screenshots,
        "results": [asdict(r) for r in results],
    }
    report_path = E2E_DIR / "results.json"
    report_path.write_text(json.dumps(report, indent=2))
    print(f"\nE2E Summary: {passed} passed, {failed} failed | Screenshots: {len(screenshots)} | Report: {report_path}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
