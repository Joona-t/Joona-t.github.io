#!/usr/bin/env python3
"""Generates the 1984 three-ink OG social preview card (1200x630) for Anthropic Watch.

Renders anthropic-watch/og.png using Playwright + self-hosted Anton / Atkinson Hyperlegible
fonts and our segmented-ring watching eye (anthropic-watch/assets/eye-still.svg) at native
vector sharpness. Verifies exact 1200x630 pixel dimensions on completion.

Usage:
    python3.13 scripts/make_anthropic_watch_og.py [--chrome]
"""
import functools
import http.server
import sys
import threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
WATCH_DIR = ROOT / "anthropic-watch"
OUT_PATH = WATCH_DIR / "og.png"
WIDTH, HEIGHT = 1200, 630

OG_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  @font-face {
    font-family: "Anton";
    src: url("/assets/fonts/anton-latin.woff") format("woff");
    font-weight: 400;
  }
  @font-face {
    font-family: "Atkinson Hyperlegible";
    src: url("/assets/fonts/atkinson.woff2") format("woff2");
    font-weight: 400;
  }
  @font-face {
    font-family: "Atkinson Hyperlegible";
    src: url("/assets/fonts/atkinson-bold.woff2") format("woff2");
    font-weight: 700;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #c8251b;
    color: #fff6e4;
    font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  }

  .poster {
    position: relative;
    width: 1200px;
    height: 630px;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(circle at 77% 46%, rgba(18, 13, 11, 0.14) 0%, rgba(18, 13, 11, 0) 44%),
      linear-gradient(135deg, #cf291f 0%, #c8251b 55%, #b11e15 100%);
    border-top: 10px solid #120d0b;
  }

  .poster-body {
    flex: 1;
    display: grid;
    grid-template-columns: 600px 500px;
    align-items: center;
    padding: 22px 44px 12px 56px;
  }

  .copy {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 18px;
    z-index: 2;
  }

  .stamp {
    display: inline-block;
    padding: 6px 14px 5px;
    border: 3px solid #fff6e4;
    color: #fff6e4;
    font-family: "Anton", Impact, sans-serif;
    font-size: 20px;
    letter-spacing: 0.08em;
    line-height: 1.1;
    text-transform: uppercase;
    transform: rotate(-2deg);
    transform-origin: left center;
  }

  h1 {
    font-family: "Anton", Impact, sans-serif;
    font-size: 122px;
    font-weight: 400;
    line-height: 0.9;
    letter-spacing: 0.01em;
    color: #fff6e4;
    text-transform: uppercase;
    text-shadow: 4px 5px 0 rgba(18, 13, 11, 0.35);
  }

  h1 span {
    display: block;
  }

  .sub-band {
    display: inline-block;
    margin-top: 4px;
    padding: 8px 18px 7px;
    background: #120d0b;
    color: #fff6e4;
    font-family: "Anton", Impact, sans-serif;
    font-size: 34px;
    letter-spacing: 0.07em;
    line-height: 1.05;
    text-transform: uppercase;
  }

  .deck {
    max-width: 580px;
    font-size: 21px;
    font-weight: 700;
    line-height: 1.35;
    color: #fff6e4;
  }

  .eye-stage {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
  }

  .eye-stage img {
    width: 484px;
    height: 484px;
    display: block;
  }

  .footer-bar {
    height: 68px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 56px;
    background: #120d0b;
    border-top: 3px solid #fff6e4;
  }

  .footer-url {
    font-family: "Anton", Impact, sans-serif;
    font-size: 26px;
    letter-spacing: 0.06em;
    color: #fff6e4;
    text-transform: uppercase;
  }

  .footer-tags {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #d9cab0;
    text-transform: uppercase;
  }
</style>
</head>
<body>
  <div class="poster">
    <div class="poster-body">
      <div class="copy">
        <p class="stamp">Independent Accountability Record</p>
        <h1><span>Anthropic</span><span>Watch</span></h1>
        <p class="sub-band">Accountability Ledger</p>
        <p class="deck">Privacy breaches, hidden device trackers, dropped safety pledges, lawsuits, and archived public statements.</p>
      </div>
      <div class="eye-stage">
        <img src="/assets/eye-still.svg" alt="" width="492" height="492">
      </div>
    </div>
    <div class="footer-bar">
      <span class="footer-url">lovespark.love/anthropic-watch</span>
      <span class="footer-tags">Primary Sources &middot; Receipts &middot; Court Dockets</span>
    </div>
  </div>
</body>
</html>
"""


class OGHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/", "/og.html"):
            body = OG_HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def log_message(self, *args):
        pass


def main() -> None:
    if not (WATCH_DIR / "assets" / "eye-still.svg").exists():
        raise SystemExit("Missing anthropic-watch/assets/eye-still.svg (run make_anthropic_watch_eye.py first)")

    handler = functools.partial(OGHandler, directory=str(WATCH_DIR))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/og.html"

    use_chrome = "--chrome" in sys.argv
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome") if use_chrome else p.chromium.launch()
        except Exception:
            browser = p.chromium.launch(channel="chrome")
        ctx = browser.new_context(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
        page = ctx.new_page()
        page.goto(url, wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(120)

        # Verify zero text overlap and zero canvas clipping on the watching eye artwork
        bounds_err = page.evaluate("""() => {
          const eye = document.querySelector('.eye-stage img').getBoundingClientRect();
          const copy = document.querySelector('.copy').getBoundingClientRect();
          const footer = document.querySelector('.footer-bar').getBoundingClientRect();
          const errs = [];
          if (copy.right > eye.left - 8) errs.push(`copy overlaps eye (${copy.right} vs ${eye.left})`);
          if (eye.right > 1188) errs.push(`eye clipped right (${eye.right})`);
          if (eye.top < 12) errs.push(`eye clipped top (${eye.top})`);
          if (eye.bottom > footer.top - 4) errs.push(`eye overlaps footer (${eye.bottom} vs ${footer.top})`);
          return errs;
        }""")
        if bounds_err:
            browser.close()
            raise SystemExit("OG card layout error: " + "; ".join(bounds_err))

        page.screenshot(path=str(OUT_PATH), type="png")
        browser.close()

    httpd.shutdown()
    im = Image.open(OUT_PATH)
    if im.size != (WIDTH, HEIGHT):
        raise SystemExit(f"Expected {WIDTH}x{HEIGHT}, got {im.size}")
    print(f"Wrote {OUT_PATH.relative_to(ROOT)} ({im.size[0]}x{im.size[1]}, {OUT_PATH.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
