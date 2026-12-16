"""Reproducible citizen-to-officer E2E verification harness for Nivaar.

Usage (requires Python >= 3.10 with `playwright` and Chromium installed, Node >= 24,
`npm ci` completed, and `.env.local` or env vars populated for Supabase):
    python tests/e2e/verify-workflows.py

Creates synthetic `.example.test` citizen and `DEMO_WARD_A` officer fixtures, runs
`tests/integration/report-route.mts` plus browser E2E across `/auth/login`, `/officer`
(citizen 403 guard), `/report`, `/map`, `/citizen`, `/officer/complaints`,
`/officer/evidence`, and `/officer/proof-of-fix`, then cleans up all temporary rows
and storage objects in a `finally` block. Never logs secrets or credentials.
"""

import argparse
import json
import os
import secrets
import shutil
import socket
import struct
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
import zlib
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = REPO_DIR / ".env.local"


def load_env_file(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    if not path.exists():
        return env
    for line in path.read_text(encoding="utf-8").splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        k, v = k.strip(), v.strip()
        if len(v) >= 2 and ((v[0] == '"' and v[-1] == '"') or (v[0] == "'" and v[-1] == "'")):
            v = v[1:-1]
        env[k] = v
    return env


def make_png_bytes(width: int = 100, height: int = 80, rgb: tuple[int, int, int] = (96, 137, 201)) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    raw = (b"\x00" + bytes(rgb) * width) * height
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def supa_req(base_url: str, route: str, api_key: str, bearer: str, method: str = "GET", body=None):
    headers = {"apikey": api_key, "Authorization": f"Bearer {bearer}"}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(f"{base_url}{route}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            text = resp.read().decode("utf-8", errors="replace")
            return resp.status, (json.loads(text) if text else None)
    except urllib.error.HTTPError as exc:
        text = exc.read().decode("utf-8", errors="replace")
        return exc.code, (json.loads(text) if text else None)


def wait_for_server(base_url: str, timeout_s: float = 35.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(base_url, timeout=2) as resp:
                if resp.status == 200:
                    return
        except Exception:
            pass
        time.sleep(0.35)
    raise RuntimeError("next start server did not become ready in time")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run reproducible Nivaar browser workflow verification.")
    parser.add_argument("--skip-build", action="store_true", help="Reuse an existing .next build targeting the chosen port.")
    parser.add_argument("--port", type=int, default=0, help="Port for next start (0 allocates a free ephemeral port).")
    args = parser.parse_args()

    file_env = load_env_file(ENV_PATH)
    supabase_url = (os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or file_env.get("NEXT_PUBLIC_SUPABASE_URL") or "").rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or file_env.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    anon_key = os.environ.get("NEXT_PUBLIC_SUPABASE_ANON_KEY") or file_env.get("NEXT_PUBLIC_SUPABASE_ANON_KEY") or ""
    if not supabase_url or not service_key or not anon_key:
        raise RuntimeError("Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY.")

    node_bin = shutil.which("node") or "node"
    node_ver = subprocess.check_output([node_bin, "-v"], text=True).strip()

    suffix = secrets.token_hex(5)
    citizen_email = f"nivaar-e2e-cit-{suffix}@example.test"
    officer_email = f"nivaar-e2e-off-{suffix}@example.test"
    password = f"Nivaar!{secrets.token_urlsafe(12)}"

    created_users: list[str] = []
    ticket_id: str | None = None
    proc: subprocess.Popen[str] | None = None
    summary: dict[str, object] = {"node_version": node_ver}

    with tempfile.TemporaryDirectory(prefix="nivaar-e2e-") as tmpdir:
        tmp_path = Path(tmpdir)
        before_png = tmp_path / f"before_{suffix}.png"
        after_png = tmp_path / f"after_{suffix}.png"
        before_png.write_bytes(make_png_bytes(100, 80, (96, 137, 201)))
        after_png.write_bytes(make_png_bytes(100, 80, (46, 125, 50)))

        try:
            st, wdata = supa_req(
                supabase_url,
                "/rest/v1/wards?code=eq.DEMO_WARD_A&select=id,code,name,bbox_min_lat,bbox_max_lat,bbox_min_lon,bbox_max_lon",
                service_key,
                service_key,
            )
            assert st == 200 and isinstance(wdata, list) and len(wdata) == 1, f"DEMO_WARD_A lookup failed: {st}"
            ward = wdata[0]
            ward_lat = (ward["bbox_min_lat"] + ward["bbox_max_lat"]) / 2.0
            ward_lng = (ward["bbox_min_lon"] + ward["bbox_max_lon"]) / 2.0

            for label, email in [("cit", citizen_email), ("off", officer_email)]:
                ust, udata = supa_req(
                    supabase_url,
                    "/auth/v1/admin/users",
                    service_key,
                    service_key,
                    method="POST",
                    body={
                        "email": email,
                        "password": password,
                        "email_confirm": True,
                        "user_metadata": {"full_name": f"E2E {label} {suffix}"},
                    },
                )
                assert 200 <= ust < 300 and isinstance(udata, dict) and "id" in udata, f"Create user failed: {ust}"
                created_users.append(udata["id"])
            _, officer_id = created_users

            pst, _ = supa_req(
                supabase_url,
                "/rest/v1/rpc/admin_provision_ward_membership",
                service_key,
                service_key,
                method="POST",
                body={"p_ward_code": "DEMO_WARD_A", "p_user_id": officer_id, "p_role": "officer", "p_active": True},
            )
            assert 200 <= pst < 300, f"Provision DEMO_WARD_A officer failed: {pst}"

            port = args.port or find_free_port()
            base_url = f"http://localhost:{port}"
            child_env = os.environ.copy()
            child_env.update(file_env)
            child_env["PORT"] = str(port)
            child_env["NEXT_PUBLIC_APP_URL"] = base_url
            child_env["NEXT_PUBLIC_SITE_URL"] = base_url
            child_env["TEST_APP_ORIGIN"] = base_url

            next_bin = str(REPO_DIR / "node_modules" / "next" / "dist" / "bin" / "next")
            if not args.skip_build:
                subprocess.run([node_bin, next_bin, "build"], cwd=str(REPO_DIR), env=child_env, check=True)

            proc = subprocess.Popen(
                [node_bin, next_bin, "start", "-H", "localhost", "-p", str(port)],
                cwd=str(REPO_DIR),
                env=child_env,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
            )
            wait_for_server(base_url, 35.0)

            route_smoke = subprocess.run(
                [node_bin, "--env-file=.env.local", "tests/integration/report-route.mts"],
                cwd=str(REPO_DIR),
                env=child_env,
                capture_output=True,
                text=True,
                check=False,
            )
            summary["report_route_smoke_returncode"] = route_smoke.returncode
            assert route_smoke.returncode == 0, f"report-route.mts failed: {route_smoke.stdout} {route_smoke.stderr}"

            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                console_errors: list[str] = []
                page_errors: list[str] = []
                server_500s: list[str] = []

                def attach(pg):
                    pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
                    pg.on("pageerror", lambda e: page_errors.append(str(e)))
                    pg.on("response", lambda r: server_500s.append(f"{r.status} {r.url}") if r.status >= 500 else None)

                # 1. Citizen workflow: login -> /officer 403 -> /report intake -> /map & /citizen confirm
                ctx_cit = browser.new_context(
                    viewport={"width": 1440, "height": 900},
                    permissions=["geolocation"],
                    geolocation={"latitude": ward_lat, "longitude": ward_lng, "accuracy": 18},
                )
                page = ctx_cit.new_page()
                attach(page)

                page.goto(f"{base_url}/auth/login", wait_until="networkidle")
                page.fill('input[name="email"]', citizen_email)
                page.fill('input[name="password"]', password)
                with page.expect_navigation(wait_until="networkidle", timeout=20000):
                    page.click('button[type="submit"]:has-text("Sign in")')

                page.goto(f"{base_url}/officer", wait_until="networkidle")
                alert_txt = page.locator('section[role="alert"]').first.inner_text()
                assert "403" in alert_txt and "ACTIVE WARD OFFICER MEMBERSHIP REQUIRED" in alert_txt.upper()
                summary["citizen_officer_403_verified"] = True

                page.goto(f"{base_url}/report", wait_until="networkidle")
                page.wait_for_selector("text=Locked", timeout=10000)
                page.locator('input[aria-label="Upload photo from device"]').set_input_files(str(before_png))
                page.select_option('select[name="ward"]', ward["id"])
                page.fill('textarea[name="description"]', f"Reproducible E2E Ward A pothole ({suffix})")
                page.locator('input[type="checkbox"]').first.check(force=True)
                with page.expect_response(lambda r: "/api/reports" in r.url and r.request.method == "POST", timeout=30000) as rep_res:
                    page.click('button[type="submit"]')
                rep_json = rep_res.value.json()
                assert rep_res.value.status in (200, 201) and rep_json.get("ticketId")
                ticket_id = rep_json["ticketId"]
                summary["citizen_report_status"] = rep_res.value.status

                page.goto(f"{base_url}/map", wait_until="networkidle")
                assert page.locator(f'a[href="/tickets/{ticket_id}"]').count() > 0
                summary["public_map_visible"] = True

                page.goto(f"{base_url}/citizen", wait_until="networkidle")
                confirm_btn = page.locator(f'article:has(a[href="/tickets/{ticket_id}"]) button:has-text("Confirm")').first
                assert confirm_btn.count() > 0
                with page.expect_response(lambda r: f"/api/tickets/{ticket_id}/confirm" in r.url and r.request.method == "POST", timeout=15000) as conf_res:
                    confirm_btn.click()
                assert conf_res.value.status == 200 and conf_res.value.json().get("confirmed") is True
                summary["citizen_confirm_verified"] = True
                ctx_cit.close()

                # 2. Officer workflow: complaints assign -> private evidence image -> proof-of-fix closure
                ctx_off = browser.new_context(viewport={"width": 1440, "height": 900})
                opage = ctx_off.new_page()
                attach(opage)

                opage.goto(f"{base_url}/auth/login", wait_until="networkidle")
                opage.fill('input[name="email"]', officer_email)
                opage.fill('input[name="password"]', password)
                with opage.expect_navigation(wait_until="networkidle", timeout=20000):
                    opage.click('button[type="submit"]:has-text("Sign in")')

                opage.goto(f"{base_url}/officer/complaints?ticketId={ticket_id}", wait_until="networkidle")
                with opage.expect_response(lambda r: f"/api/officer/tickets/{ticket_id}/assign" in r.url and r.request.method == "POST", timeout=20000) as a_res:
                    opage.locator('button:has-text("Save Assignment")').first.click()
                assert a_res.value.status == 200 and a_res.value.json().get("status") == "assigned"
                summary["officer_assign_verified"] = True

                opage.goto(f"{base_url}/officer/evidence?ticketId={ticket_id}", wait_until="networkidle")
                opage.wait_for_timeout(400)
                imgs = opage.evaluate("() => Array.from(document.querySelectorAll('main img')).map(i => ({ complete: i.complete, nw: i.naturalWidth }))")
                assert any(i["complete"] and i["nw"] > 0 for i in imgs), f"Private evidence preview failed: {imgs}"
                summary["officer_evidence_loaded"] = True

                opage.goto(f"{base_url}/officer/proof-of-fix?ticketId={ticket_id}", wait_until="networkidle")
                opage.locator('input[type="file"]').first.set_input_files(str(after_png))
                opage.locator('input[type="checkbox"]').first.check(force=True)
                opage.locator("#proof-inspection-notes").first.fill("Reproducible E2E field inspection verified fixed")
                with opage.expect_response(lambda r: f"/api/officer/tickets/{ticket_id}/closure" in r.url and r.request.method == "POST", timeout=20000) as cl_res:
                    opage.locator('button:has-text("Approve Repair")').first.click()
                assert cl_res.value.status == 200 and cl_res.value.json().get("status") == "officer_verified"
                summary["officer_closure_verified"] = True

                assert not console_errors and not page_errors and not server_500s, f"Errors: {console_errors} {page_errors} {server_500s}"
                summary["console_errors"] = 0
                summary["page_errors"] = 0
                summary["server_500s"] = 0
                ctx_off.close()
                browser.close()
        finally:
            if proc is not None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except Exception:
                    proc.kill()

            if ticket_id and len(created_users) == 2:
                citizen_id, officer_id = created_users
                supa_req(supabase_url, "/rest/v1/rpc/admin_provision_ward_membership", service_key, service_key, "POST", {"p_ward_code": "DEMO_WARD_A", "p_user_id": officer_id, "p_role": "officer", "p_active": True})
                _, tok_d = supa_req(supabase_url, "/auth/v1/token?grant_type=password", anon_key, anon_key, "POST", {"email": officer_email, "password": password})
                if isinstance(tok_d, dict) and "access_token" in tok_d:
                    supa_req(supabase_url, "/rest/v1/rpc/officer_reopen_ticket", anon_key, tok_d["access_token"], "POST", {"p_ticket_id": ticket_id, "p_target_status": "assigned", "p_reason": "Automated E2E temporary fixture cleanup"})
                _, evs = supa_req(supabase_url, f"/rest/v1/evidence?uploader_id=in.({citizen_id},{officer_id})&select=private_object_path", service_key, service_key)
                paths = [e["private_object_path"] for e in (evs or []) if isinstance(e, dict) and e.get("private_object_path")]
                supa_req(supabase_url, f"/rest/v1/evidence?uploader_id=in.({citizen_id},{officer_id})", service_key, service_key, "DELETE")
                for tbl in ["assignments", "status_history", "ticket_confirmations", "reports", "closure_evidence"]:
                    supa_req(supabase_url, f"/rest/v1/{tbl}?ticket_id=eq.{ticket_id}", service_key, service_key, "DELETE")
                supa_req(supabase_url, f"/rest/v1/tickets?id=eq.{ticket_id}", service_key, service_key, "DELETE")
                for sp in paths:
                    supa_req(supabase_url, f"/storage/v1/object/evidence-originals/{sp}", service_key, service_key, "DELETE")
            for uid in created_users:
                supa_req(supabase_url, f"/rest/v1/ward_memberships?user_id=eq.{uid}", service_key, service_key, "DELETE")
                supa_req(supabase_url, f"/auth/v1/admin/users/{uid}", service_key, service_key, "DELETE")
            if ticket_id:
                _, rem = supa_req(supabase_url, f"/rest/v1/tickets?id=eq.{ticket_id}&select=id", service_key, service_key)
                summary["cleanup_remaining_tickets"] = len(rem) if isinstance(rem, list) else rem

    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())