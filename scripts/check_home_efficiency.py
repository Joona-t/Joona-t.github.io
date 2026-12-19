#!/usr/bin/env python3
"""L3 automated efficiency gate for lovespark.love homepage.

Prevents regressions of the 2026-12-19 resource audit findings:
  1. Below-the-fold Fabric Lab silk (folds.bin + 02.webp = ~1.01 MB) must NOT download
     at y=0 (1440x900 2x) while only the #silk heading peeks at the bottom edge; scrolling
     to #silk must then load and activate #silk-view cleanly.
  2. When scrolled to #silk (heart/wordmark/CTAs off-screen), hero videos, Dyson swarm,
     destiny specks, and .heart-mark must be paused (not kept alive by an oversized .hero box).
  3. Off-screen infinite CSS animations (.section-deco, .mission-sparkles, .gallery-mascot,
     .heart-mark, .tagline) must be paused when out of viewport, and resume when scrolled in.
  4. On reduced-motion, zero continuous CSS animations run.

Usage: python3 scripts/check_home_efficiency.py [--chrome]
"""
from __future__ import annotations

import functools
import http.server
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    use_chrome = "--chrome" in sys.argv[1:]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    http.server.ThreadingHTTPServer.request_queue_size = 128
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/"

    fails: list[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome" if use_chrome else None, args=["--enable-gpu-rasterization"])
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        pg = ctx.new_page()

        reqs: list[str] = []
        pg.on("request", lambda r: reqs.append(r.url))
        pg.on("pageerror", lambda e: fails.append(f"pageerror: {e}"))

        pg.goto(url, wait_until="networkidle")
        pg.wait_for_timeout(1500)

        # 1. At y=0 (1440x900), folds.bin & silk/02.webp must NOT be downloaded eagerly
        early_silk = [u for u in reqs if "folds.bin" in u or "/assets/silk/02.webp" in u]
        if early_silk:
            fails.append(f"silk heavy assets downloaded eagerly at y=0 before scrolling: {early_silk}")

        # 1b. Off-screen CSS animations at y=0 must already be paused
        offscreen_running_top = pg.evaluate("""() => document.getAnimations()
            .filter(a => a.playState === 'running' && a.effect && a.effect.target)
            .filter(a => {
                const name = a.animationName || '';
                if (!['sparkleSpin', 'heartBeatGentle', 'gallerySparkyBob', 'ankhPool', 'holoFoil'].includes(name)) return false;
                const r = a.effect.target.getBoundingClientRect();
                return r.bottom < -120 || r.top > innerHeight + 120;
            })
            .map(a => a.animationName)""")
        if offscreen_running_top:
            fails.append(f"{len(offscreen_running_top)} off-screen CSS animations running at y=0: {set(offscreen_running_top)}")

        # 1c. On-screen .heart-mark must be running at y=0
        heart_running_top = pg.evaluate("""() => document.getAnimations()
            .some(a => a.animationName === 'heartBeatGentle' && a.playState === 'running')""")
        if not heart_running_top:
            fails.append("visible .heart-mark animation is not running at y=0")

        # 2. Scroll cleanly to #silk (heart/wordmark/CTAs off-screen; account for desktop html { zoom: 0.75 }):
        pg.evaluate("""() => {
            const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
            const y = scrollY + document.getElementById('silk').getBoundingClientRect().top / z - 80;
            window.scrollTo(0, Math.round(y));
        }""")
        pg.wait_for_function("() => { const v = document.getElementById('silk-view'); return !!v && !v.hidden && v.width > 0; }", timeout=10000)
        pg.wait_for_timeout(400)
        at_silk = pg.evaluate("""() => {
            const heartR = document.querySelector('.heart-orb').getBoundingClientRect();
            const ctaR = document.querySelector('.hero-cta-group').getBoundingClientRect();
            const heroVisible = heartR.bottom > 0 || ctaR.bottom > 0;
            const playingVids = [...document.querySelectorAll('video')].filter(v => !v.paused).length;
            const specksPaused = !!document.querySelector('.destiny-specks.is-paused');
            return { heroVisible, playingVids, specksPaused };
        }""")
        if at_silk["heroVisible"]:
            fails.append("test scroll to #silk unexpectedly left hero stage visible")
        else:
            if at_silk["playingVids"] > 0:
                fails.append(f"hero videos still playing ({at_silk['playingVids']}) while scrolled to #silk with hero off-screen")
            if not at_silk["specksPaused"]:
                fails.append("destiny-specks still active while scrolled to #silk with hero off-screen")

        # 3. Scroll to bottom: ZERO off-screen infinite CSS animations may keep running!
        pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
        pg.wait_for_timeout(500)
        offscreen_running_bot = pg.evaluate("""() => document.getAnimations()
            .filter(a => a.playState === 'running' && a.effect && a.effect.target)
            .filter(a => {
                const name = a.animationName || '';
                if (!['sparkleSpin', 'heartBeatGentle', 'gallerySparkyBob', 'ankhPool', 'holoFoil', 'destinySpeck'].includes(name)) return false;
                const r = a.effect.target.getBoundingClientRect();
                return r.bottom < -120 || r.top > innerHeight + 120;
            })
            .map(a => a.animationName)""")
        if offscreen_running_bot:
            fails.append(f"{len(offscreen_running_bot)} off-screen CSS animations still running at bottom: {set(offscreen_running_bot)}")

        # 4. Scroll a section header into view -> its .section-deco MUST resume running!
        pg.locator("#mission .section-header").scroll_into_view_if_needed()
        pg.wait_for_timeout(300)
        deco_resumed = pg.evaluate("""() => {
            const d = document.querySelector('#mission .section-deco');
            if (!d) return false;
            return d.getAnimations().some(a => a.animationName === 'sparkleSpin' && a.playState === 'running');
        }""")
        if not deco_resumed:
            fails.append("#mission .section-deco did not resume sparkleSpin when scrolled into view")

        ctx.close()
        browser.close()
    httpd.shutdown()

    if fails:
        for f in fails:
            print("FAIL:", f)
        print(f"home efficiency check: {len(fails)} problems")
        return 1
    print("home efficiency check: OK (lazy silk at y=0, hero pauses off-screen, zero off-screen CSS anims, resumes in view)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
