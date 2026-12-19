"""Verify sw.js serves newly deployed HTML on the very first visit (never stale-while-revalidate HTML).

Root cause (2026-12-18): commit a610489 moved #kotoba-promo-card from #music to #learning and deployed to
GitHub Pages, but returning browsers still saw the old page >10 hours later because sw.js returned stale
cached HTML immediately on navigate (stale-while-revalidate) and never bypassed HTTP max-age=600.

This L3 check boots a local mutable server with the repo's real sw.js and proves in headless Chromium:
  1. First navigation after an HTML deploy (v1 -> v2) immediately renders v2 on load #1 (even with
     Cache-Control: max-age=600 on the server, simulating GitHub Pages).
  2. Redirect navigations (/old-path -> /new-path/) succeed cleanly under the active service worker.
  3. Offline / 503 fallback still serves the last cached HTML when the origin is unreachable.
  4. Hashed /reads/covers/<12-hex>.webp assets are served cache-first (zero origin hit on repeat).
  5. script.js registers sw.js with updateViaCache: 'none'.

Usage: python3 scripts/check_sw_freshness.py [--chrome]
"""
import http.server
import re
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    use_chrome = "--chrome" in sys.argv[1:]
    sw_bytes = (ROOT / "sw.js").read_bytes()
    script_src = (ROOT / "script.js").read_text(encoding="utf-8")

    fails = []
    if not re.search(r"register\s*\([^)]*updateViaCache\s*:\s*['\"]none['\"]", script_src):
        fails.append("script.js must register sw.js with { updateViaCache: 'none' }")

    state = {"ver": "v1", "status": 200, "cover_hits": 0}
    sample_cover = next((ROOT / "reads" / "covers").glob("*.webp"))
    sample_cover_bytes = sample_cover.read_bytes()
    sample_cover_path = f"/reads/covers/{sample_cover.name}"

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if path == "/sw.js":
                self.send_response(200)
                self.send_header("Content-Type", "application/javascript; charset=utf-8")
                self.send_header("Cache-Control", "max-age=600")
                self.end_headers()
                self.wfile.write(sw_bytes)
                return
            if path == "/redirect-test":
                self.send_response(301)
                self.send_header("Location", "/redirect-target/")
                self.end_headers()
                return
            if path == "/redirect-target/":
                body = b"<!doctype html><html><body><main id='target'>redirected-ok</main></body></html>"
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Cache-Control", "max-age=600")
                self.end_headers()
                self.wfile.write(body)
                return
            if path == sample_cover_path:
                state["cover_hits"] += 1
                self.send_response(200)
                self.send_header("Content-Type", "image/webp")
                self.send_header("Cache-Control", "max-age=600")
                self.end_headers()
                self.wfile.write(sample_cover_bytes)
                return
            if path in ("/", "/index.html"):
                if state["status"] != 200:
                    self.send_response(state["status"])
                    self.send_header("Content-Type", "text/plain")
                    self.end_headers()
                    self.wfile.write(b"origin down")
                    return
                ver = state["ver"]
                body = (
                    f"<!doctype html><html><body>"
                    f"<main id='ver' data-ver='{ver}'>{ver}</main>"
                    f"<script>navigator.serviceWorker.register('/sw.js', {{updateViaCache:'none'}});</script>"
                    f"</body></html>"
                ).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                # Simulate GitHub Pages' 10-minute browser HTTP cache without ETag change-hiding
                self.send_header("Cache-Control", "max-age=600")
                self.send_header("ETag", f'"{ver}"')
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(404)
            self.end_headers()

    http.server.ThreadingHTTPServer.request_queue_size = 64
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{httpd.server_address[1]}"

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome" if use_chrome else None)
        ctx = browser.new_context()
        pg = ctx.new_page()

        # 1. Load v1 and wait until sw.js is active and controlling the page
        pg.goto(base + "/", wait_until="networkidle")
        pg.evaluate("() => navigator.serviceWorker.ready")
        # Reload once under active SW so v1 is cached in CacheStorage and browser HTTP cache
        pg.goto(base + "/", wait_until="networkidle")
        ctrl = pg.evaluate("() => !!navigator.serviceWorker.controller")
        v_initial = pg.locator("#ver").text_content()
        if not ctrl:
            fails.append("sw.js did not take control of the page")
        if v_initial != "v1":
            fails.append(f"expected initial v1, got {v_initial!r}")

        # 2. Deploy v2 on origin; the VERY FIRST navigation must show v2 (not stale v1)
        state["ver"] = "v2"
        pg.goto(base + "/", wait_until="networkidle")
        v_after_deploy = pg.locator("#ver").text_content()
        if v_after_deploy != "v2":
            fails.append(f"first navigation after deploy served stale {v_after_deploy!r} instead of 'v2'")

        # 3. Redirect navigation under active SW must follow cleanly without ERR_FAILED
        try:
            pg.goto(base + "/redirect-test", wait_until="networkidle")
            if not pg.url.endswith("/redirect-target/") or pg.locator("#target").text_content() != "redirected-ok":
                fails.append(f"redirect navigation landed on {pg.url!r} with wrong content")
        except Exception as e:
            fails.append(f"redirect navigation failed under sw.js: {e}")

        # 4. Hashed /reads/covers/*.webp must be served cache-first (only 1 origin hit across 2 fetches)
        s1 = pg.evaluate(f"async () => (await fetch({sample_cover_path!r})).status")
        s2 = pg.evaluate(f"async () => (await fetch({sample_cover_path!r})).status")
        if s1 != 200 or s2 != 200 or state["cover_hits"] != 1:
            fails.append(f"hashed cover cache-first failed: statuses=({s1},{s2}), origin_hits={state['cover_hits']} (expected 1)")

        # 5. 503 origin outage must fall back cleanly to cached v2
        state["status"] = 503
        try:
            pg.goto(base + "/", wait_until="networkidle")
            v_fallback = pg.locator("#ver").text_content()
            if v_fallback != "v2":
                fails.append(f"503 fallback expected cached 'v2', got {v_fallback!r}")
        except Exception as e:
            fails.append(f"503 fallback failed under sw.js: {e}")

        browser.close()
    httpd.shutdown()

    if fails:
        print("SW FRESHNESS FAIL: " + "; ".join(fails))
        return 1
    print("sw.js HTML freshness, hashed cover cache-first, redirect, and 503 fallback: OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
