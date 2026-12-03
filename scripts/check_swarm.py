#!/usr/bin/env python3
"""Dyson swarm clearance check (rendered pixels, not formulas).

For every theme that draws the swarm and six widths (1440 to 360), reads the swarm's own canvases and fails when:
  heart  - any swarm pixel lies inside the heart's silhouette (the ink of all 108 frames of heart-pulse.mp4 as
           row extents, the same table as script.js HEART, taken at the 1.067 breath peak),
  mark   - any orbit pixel lies over the LoveSpark wordmark's box (the ascent's motes, .dyson-rise, start on the
           letters by design, so they are held only to the heart, bar and edge rules),
  bar    - any swarm pixel lies under the sticky site bar with the page at the top,
  edge   - any swarm pixel lies outside the viewport (sideways scroll / clipped arcs).
Samples 4 moments of the orbit per case. Usage: check_swarm.py [site root] (default: repo root). Exit 1 on failure.
Added 2026-12-03 after the swarm crossed the heart on phones (BUGS_AND_ITERATIONS.md, swarm v5).
"""
import functools, http.server, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parent.parent)
THEMES = ["kr-holo", "kr-seoul", "kr-gingham", "kr-neon", "bubblegum", "pink"]
SIZES = [(1440, 900), (1024, 768), (768, 1024), (600, 900), (390, 844), (360, 740)]
MEASURE = """(() => {
  const cv = [...document.querySelectorAll('.dyson-swarm canvas')];
  if (!cv.length) return null;
  const HEART = [[.1875,.33,.67],[.20,.304,.694],[.23,.271,.725],[.26,.252,.746],[.29,.242,.754],[.32,.238,.758],
    [.35,.238,.762],[.38,.238,.758],[.41,.246,.754],[.44,.254,.74],[.47,.271,.725],[.50,.285,.706],[.53,.312,.685],
    [.56,.331,.662],[.59,.373,.625],[.62,.404,.598],[.65,.435,.567],[.68,.467,.531],[.702,.5,.5]];
  const hm = document.querySelector('.heart-mark'), bar = document.querySelector('.site-bar');
  const mk = document.querySelector('.hero-mark'), mr = mk ? mk.getBoundingClientRect() : null;
  const hr = hm.getBoundingClientRect(), k = 1.067 / (hr.width / hm.offsetWidth);   // grow to the breath peak
  const cx = hr.left + hr.width / 2, cy = hr.top + hr.height / 2, w = hr.width * k, h = hr.height * k;
  // silhouette as a row lookup: for a page y, the heart's x extent (linear between table rows), or null outside
  const span = (py) => { const fy = (py - cy) / h + .5;
    for (let i = 0; i + 1 < HEART.length; i++) { const [y0,l0,r0] = HEART[i], [y1,l1,r1] = HEART[i+1];
      if (fy >= y0 && fy <= y1) { const u = (fy - y0) / (y1 - y0);
        return [cx + (l0 + (l1 - l0) * u - .5) * w, cx + (r0 + (r1 - r0) * u - .5) * w]; } }
    return null; };
  const barBottom = bar ? bar.getBoundingClientRect().bottom : 0;
  let inHeart = 0, underBar = 0, offEdge = 0, onMark = 0, minY = 1e9, heartGap = 1e9;
  for (const c of cv) {
    const ascent = c.classList.contains('dyson-rise');
    const r = c.getBoundingClientRect(), sx = c.width / r.width, sy = c.height / r.height;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) { const py = r.top + y / sy, sp = span(py);
      for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] < 12) continue;
        const px = r.left + x / sx;
        minY = Math.min(minY, py);
        if (sp) { if (px > sp[0] && px < sp[1]) inHeart++; else heartGap = Math.min(heartGap, px < sp[0] ? sp[0] - px : px - sp[1]); }
        if (py < barBottom) underBar++;
        if (px < 0 || px > innerWidth) offEdge++;
        if (!ascent && mr && px > mr.left && px < mr.right && py > mr.top + mr.height * .12 && py < mr.bottom) onMark++;
      } }
  }
  return { inHeart, underBar, offEdge, onMark, barGap: Math.round(minY - barBottom), heartGap: Math.round(heartGap) };
})()"""

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def main():
    http.server.ThreadingHTTPServer.request_queue_size = 128   # default backlog 5 resets Chromium's parallel connections
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/"
    fails = cases = 0
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, h in SIZES:
            pg = br.new_page(viewport={"width": w, "height": h})
            for t in THEMES:
                pg.goto(url); pg.evaluate(f"localStorage.setItem('lovespark-theme','{t}')")
                pg.goto(url, wait_until="networkidle"); pg.evaluate("scrollTo(0,0)")
                worst = None
                for _ in range(4):                       # 4 moments of the orbit and the sway
                    pg.wait_for_timeout(900)
                    m = pg.evaluate(MEASURE)
                    if m is None: break
                    if worst is None: worst = m
                    else:
                        for key in ("inHeart", "underBar", "offEdge", "onMark"): worst[key] = max(worst[key], m[key])
                        for key in ("barGap", "heartGap"): worst[key] = min(worst[key], m[key])
                cases += 1
                if worst is None:
                    print(f"{w:5} {t:10} FAIL no swarm drawn"); fails += 1; continue
                bad = [k for k in ("inHeart", "underBar", "offEdge", "onMark") if worst[k]]
                fails += bool(bad)
                print(f"{w:5} {t:10} {'FAIL ' + ','.join(bad) if bad else 'ok'}  {worst}")
            pg.close()
        br.close()
    print(f"swarm clearance: {cases - fails}/{cases} cases clean")
    sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
