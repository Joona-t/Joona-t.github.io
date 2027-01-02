#!/usr/bin/env python3
"""Anthropic Watch hero & animation check.

Verifies at 7 widths (2560..360 px) in both Paper and Night themes:
  1. The 1984 segmented-ring eye box never crosses any hero text (title, stamp, deck, 3 meta cells).
  2. Zero sideways scroll across all widths.
  3. Motion ON: eye moves and executes its real-time blink at 19.2s (or SVG pauseAnimations/setCurrentTime check).
  4. Motion REDUCED: <picture> serves eye-still.svg with zero animation.

Usage:
    python3 scripts/check_anthropic_watch_hero.py [--chrome]
"""
import functools
import http.server
import io
import sys
import threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
USE_CHROME = "--chrome" in sys.argv
WIDTHS = (2560, 1920, 1280, 1024, 768, 390, 360)

MEASURE = r"""
() => {
  const art = document.querySelector('.hero-art'), a = art.getBoundingClientRect();
  const texts = [];
  for (const sel of ['.hero h1 span', '.hero-stamp', '.hero-deck', '.hero-meta dt', '.hero-meta dd']) {
    for (const el of document.querySelectorAll(sel)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const q of range.getClientRects()) {
        texts.push({sel, x0: q.left, y0: q.top, x1: q.right, y1: q.bottom});
      }
    }
  }
  const stamp = document.querySelector('.hero-stamp').getBoundingClientRect();
  texts.push({sel: '.hero-stamp box', x0: stamp.left, y0: stamp.top, x1: stamp.right, y1: stamp.bottom});
  const problems = new Set();
  for (const t of texts) {
    if (t.x0 < a.right && t.x1 > a.left && t.y0 < a.bottom && t.y1 > a.top) {
      problems.add('eye over ' + t.sel);
    }
  }
  if (document.documentElement.scrollWidth > innerWidth) problems.add('sideways scroll');
  if (texts.length < 8) problems.add('hero text not found (' + texts.length + ' lines)');
  return [...problems];
}
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{httpd.server_address[1]}/anthropic-watch/"

fails = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome") if USE_CHROME else p.chromium.launch()

    # 1. Geometry check at 7 widths x 2 themes
    for theme in ("paper", "night"):
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        page.goto(URL, wait_until="networkidle")
        page.select_option("#theme", theme)
        for w in WIDTHS:
            page.set_viewport_size({"width": w, "height": 900})
            page.wait_for_timeout(80)
            errs = page.evaluate(MEASURE)
            if errs:
                fails.append(f"{theme}@{w}: {', '.join(errs)}")
        ctx.close()

    # 2. Reduced-motion check: must resolve currentSrc to eye-still.svg
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    page = ctx.new_page()
    page.goto(URL, wait_until="networkidle")
    still_src = page.evaluate("document.querySelector('.hero-art img').currentSrc")
    if "eye-still.svg" not in still_src:
        fails.append(f"reduced-motion did not load eye-still.svg (got {still_src})")
    ctx.close()

    # 3. Animated SVG blink check (exact time probe at open=0.1s vs shut=19.36s)
    ctx = browser.new_context(viewport={"width": 600, "height": 600})
    page = ctx.new_page()
    svg_src = (ROOT / "anthropic-watch/assets/eye.svg").read_text(encoding="utf-8")
    page.set_content(f'<!doctype html><body style="margin:0;background:#c8251b"><div style="width:600px;height:600px">{svg_src}</div></body>')
    page.evaluate("const s=document.querySelector('svg'); s.pauseAnimations(); s.setCurrentTime(0.1);")
    open_im = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    page.evaluate("const s=document.querySelector('svg'); s.setCurrentTime(19.36);")
    shut_im = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    # Sclera center-left pixel around (235, 305) is bright bone open (>180), dark lid shut (<100)
    open_lum = sum(open_im.getpixel((235, 305))) / 3.0
    shut_lum = sum(shut_im.getpixel((235, 305))) / 3.0
    if not (open_lum > 160 and shut_lum < 110):
        fails.append(f"blink check failed: open sclera lum={open_lum:.1f}, shut lid lum={shut_lum:.1f}")
    ctx.close()
    browser.close()

if fails:
    print("ANTHROPIC WATCH HERO CHECK FAILED:")
    for f in fails:
        print(" -", f)
    sys.exit(1)

print(f"Anthropic Watch hero check PASSED: 7 widths x 2 themes (0 overlaps), reduced-motion OK, blink OK (open={open_lum:.0f} -> shut={shut_lum:.0f}).")
