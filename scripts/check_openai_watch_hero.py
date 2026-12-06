#!/usr/bin/env python3
"""OpenAI Watch hero check: the eye and its sunburst must never touch the hero's text.

On 2026-12-06 the first poster design printed the eye through the title letters, and Joona
asked for it gone ("dont have eye overlapping text make it clean and elegant"). This check keeps
it gone. At 7 widths in both themes it fails when:
  - the eye picture's box crosses any line of hero text (title, stamp, summary, the three facts);
  - the sunburst halo behind the eye reaches any of that text;
  - the title has a picture clipped into its letters;
  - the page scrolls sideways.
It also checks the motion: the eye moves for visitors who allow motion and is perfectly still for
visitors who ask for reduced motion, and the eye blinks at the end of its 20 second cycle (Joona,
2026-12-06: "At the end of the current animation, I want it to be able to ... blink"). The blink
test watches the pupil in real time from 18.5 s to 21 s after load, so a full run takes ~45 s.

    python3 scripts/check_openai_watch_hero.py             # checks this checkout
    python3 scripts/check_openai_watch_hero.py --selftest  # must FAIL: pulls the eye over the title

Needs Playwright with Chromium. Serves the checkout on a free local port for the length of the run.
"""
import functools, hashlib, http.server, io, socketserver, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SELFTEST = "--selftest" in sys.argv
BREAK = ".hero-art{margin-left:-22rem}" if SELFTEST else ""
WIDTHS = (2560, 1920, 1280, 1024, 768, 390, 360)

MEASURE = r"""
() => {
  const art = document.querySelector('.hero-art'), a = art.getBoundingClientRect();
  const halo = getComputedStyle(art, '::before');
  const rx = parseFloat(halo.width) / 2, ry = parseFloat(halo.height) / 2;
  const cx = a.left + a.width * 0.503, cy = a.top + a.height * 0.5;      // the pupil
  const texts = [];
  for (const sel of ['.hero h1 span', '.hero-stamp', '.hero-deck', '.hero-meta dt', '.hero-meta dd'])
    for (const el of document.querySelectorAll(sel)) {
      const range = document.createRange(); range.selectNodeContents(el);
      for (const q of range.getClientRects()) texts.push({sel, x0: q.left, y0: q.top, x1: q.right, y1: q.bottom});
    }
  const stamp = document.querySelector('.hero-stamp').getBoundingClientRect();   // rotated box, border included
  texts.push({sel: '.hero-stamp box', x0: stamp.left, y0: stamp.top, x1: stamp.right, y1: stamp.bottom});
  const problems = new Set();
  for (const t of texts) {
    if (t.x0 < a.right && t.x1 > a.left && t.y0 < a.bottom && t.y1 > a.top) problems.add('eye over ' + t.sel);
    const nx = Math.max(t.x0, Math.min(cx, t.x1)), ny = Math.max(t.y0, Math.min(cy, t.y1));
    if (Math.hypot((nx - cx) / rx, (ny - cy) / ry) < 1) problems.add('rays under ' + t.sel);
  }
  if (getComputedStyle(document.querySelector('.hero h1')).webkitBackgroundClip === 'text') problems.add('picture clipped into the title');
  if (document.documentElement.scrollWidth > innerWidth) problems.add('sideways scroll');
  if (texts.length < 10) problems.add('hero text not found (' + texts.length + ' lines)');
  return [...problems];
}
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def pupil_ink(page):
    """Share of ink-dark pixels in a small patch at the pupil's resting centre (1.0 open, low shut)."""
    box = page.locator(".hero-art img").bounding_box()
    cx, cy = box["x"] + box["width"] * 0.503, box["y"] + box["height"] * 0.5
    r = max(3, box["width"] * 0.008)
    shot = Image.open(io.BytesIO(page.screenshot(clip={"x": cx - r, "y": cy - r, "width": 2 * r, "height": 2 * r}))).convert("L")
    px = list(shot.get_flattened_data()) if hasattr(shot, "get_flattened_data") else list(shot.getdata())
    return sum(1 for v in px if v < 60) / len(px)


def art_frame(page):
    box = page.locator(".hero-art").bounding_box()
    return hashlib.md5(page.screenshot(clip=box)).hexdigest()


server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
server.daemon_threads = True
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_address[1]}/openai-watch/"
problems = 0
checked = 0
with sync_playwright() as p:
    browser = p.chromium.launch()

    def open_page(width, theme, reduced=False):
        ctx = browser.new_context(viewport={"width": width, "height": 900},
                                  reduced_motion="reduce" if reduced else "no-preference")
        ctx.add_init_script(f"try{{localStorage.setItem('openai-watch-theme','{theme}')}}catch(e){{}}")
        page = ctx.new_page()
        page.goto(url)
        page.wait_for_selector(".update-card")
        page.evaluate("document.fonts.ready")
        if BREAK:
            page.add_style_tag(content=BREAK)
        return ctx, page

    for theme in ("paper", "night"):
        for width in WIDTHS:
            ctx, page = open_page(width, theme)
            found = page.evaluate(MEASURE)
            checked += 1
            problems += len(found)
            for item in found:
                print(f"FAIL [{width}px {theme}] {item}")
            ctx.close()

    if not SELFTEST:
        ctx, page = open_page(1280, "paper", reduced=True)
        page.wait_for_timeout(500)
        first = art_frame(page)
        page.wait_for_timeout(2500)
        if art_frame(page) != first:
            problems += 1
            print("FAIL [reduced motion] the eye moved")
        ctx.close()
        ctx, page = open_page(1280, "paper")
        page.wait_for_timeout(500)
        first = art_frame(page)
        page.wait_for_timeout(6000)
        if art_frame(page) == first:
            problems += 1
            print("FAIL [motion] the eye did not move in 6 seconds")
        ctx.close()
        ctx, page = open_page(1280, "paper")
        start = time.monotonic()
        open_ink = pupil_ink(page)
        while time.monotonic() - start < 18.5:
            page.wait_for_timeout(250)
        lowest = 1.0
        while time.monotonic() - start < 21.0:
            lowest = min(lowest, pupil_ink(page))
        ctx.close()
        print(f"blink: pupil ink {open_ink:.2f} open, lowest {lowest:.2f} between 18.5 and 21 s")
        if open_ink < 0.8 or lowest > 0.4:
            problems += 1
            print("FAIL [blink] the eye did not close at the end of its cycle")
    browser.close()
server.shutdown()
print(f"{checked} combinations checked (2 themes x {len(WIDTHS)} widths)" + ("" if SELFTEST else ", plus motion on and off") + f": {problems} problems")
sys.exit(1 if problems else 0)
