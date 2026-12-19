"""Pre-merge verification for lovespark.love (Joona 2026-11-12: "we should always have a verification step before
merging"). Run it on the branch, against a local server, before every merge; scripts/merge_pr.sh refuses to merge
without a passing run for the exact commit.

What it does, the way a visitor would:
  1. loads the home page and the Forge Notebook; any page error or console error fails;
  2. opens the theme dropdown and picks every theme in turn, and clicks the basalt / cream quick pills (the real switcher,
     View Transition wipe included); for each switch it records the longest frame gap and long tasks from click until the
     wipe finishes, the time from click until the theme's class is on <html> (apply_ms), any theme art (ankh, glyph-ink
     tiles) that went over the network after the click (late_art: the 2.1 s ankh delay of 2026-12-04; an HTTP-cache
     hit has transferSize 0 and does not count), plus whether
     the glyph field and the section titles are right for the theme afterwards;
  3. runs the diagram geometry check (scripts/check_svg_diagrams.py) on the notebook,
     and the Bvby Ash card-order check (scripts/check_set_order.py: newest video first)
     and embed check (scripts/check_embeds.py: every card plays the song it names).
     and the homepage button order (scripts/check_hero_order.py: Raw Thought first, LoveSpark Studio last).
Fails when a switch has a frame gap over --max-gap ms (default 120) or a long task over --max-task ms (default 100),
a non-retro switch takes over --max-apply ms (default 250) to apply, any theme art downloads late, or any theme ends
in the wrong state. Writes .verify/<commit>.json with the numbers.

Usage: python3 scripts/verify_site.py [--chrome] [base-url] [--runs N] [--block path-substring ...]
  --chrome uses installed headless Chrome for hardware rasterization. Timing thresholds and checks are identical.
  With no base-url it serves this checkout itself on a free port (nothing to start first). With a base-url it first
  checks that the URL serves this exact tree (home page and notebook byte for byte) and refuses otherwise: on the
  Mac mini :8766 is the fleet dashboard, so a gate pointed there would have measured the wrong server.
  --block lets you measure with a resource removed (e.g. --block glyph-field.js) to isolate a cost.
"""
import functools, http.server, json, statistics, subprocess, sys, threading, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
argv = sys.argv[1:]
use_chrome = "--chrome" in argv
if use_chrome: argv.remove("--chrome")
def opt(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
blocks = [argv[i + 1] for i, a in enumerate(argv) if a == "--block"]
pos = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or not argv[i - 1].startswith("--"))]
if pos:
    BASE, SERVED = pos[0].rstrip("/"), "given"
else:  # serve this checkout on a free port, so no other server can answer in its place
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    http.server.ThreadingHTTPServer.request_queue_size = 128   # default backlog 5 resets Chromium's parallel connections
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    BASE, SERVED = f"http://127.0.0.1:{httpd.server_address[1]}", "self"

def identity():
    """The URL must serve this tree: the home page and the notebook, byte for byte."""
    bad = []
    for path, f in (("/", "index.html"), ("/forge-notebook/", "forge-notebook/index.html")):
        try:
            got = urllib.request.urlopen(BASE + path, timeout=10).read()
        except Exception as e:
            bad.append(f"{BASE}{path}: {e}"); continue
        if got != (ROOT / f).read_bytes():
            bad.append(f"{BASE}{path} is not this tree's {f} ({len(got)} bytes served, {(ROOT / f).stat().st_size} on disk)")
    return bad
mismatch = identity()
if mismatch:
    for m in mismatch: print("REFUSED:", m)
    print("REFUSED: another server answers there. Run without a base URL (it serves this checkout itself) or point it at a server of this tree.")
    sys.exit(2)
RUNS, MAX_GAP, MAX_TASK = opt("--runs", 3), opt("--max-gap", 120.0), opt("--max-task", 100.0)
MAX_APPLY = opt("--max-apply", 250.0)
# Every theme in the dropdown, and every transition type: dark<->light<->motion, Korean<->classic, archive.
# "quick:<theme>" clicks the basalt / cream pill beside the dropdown instead of the menu.
ORDER = ["basalt", "kr-seoul", "parchment", "kr-gingham", "retro", "kr-neon", "quick:basalt", "quick:parchment", "kr-holo", "basalt"]
EXPECT = {"basalt": (True, True), "parchment": (True, True), "retro": (False, False),
          # every theme but retro letters its titles in glyph ink (2026-12-06)
          "kr-seoul": (True, True), "kr-gingham": (True, True), "kr-holo": (True, True), "kr-neon": (True, True)}
CLASS = {"basalt": "theme-basalt", "parchment": "theme-parchment", "retro": "theme-retro",
         "kr-seoul": "theme-kr-seoul", "kr-gingham": "theme-kr-gingham", "kr-holo": "theme-kr-holo", "kr-neon": "theme-kr-neon"}

PROBE = """(cls) => { window.__gaps = []; window.__tasks = []; let last = performance.now(), on = true;
  const t0 = window.__t0 = performance.now(); window.__applied = null;
  const mo = new MutationObserver(() => { if (document.documentElement.classList.contains(cls)) { window.__applied = performance.now() - t0; mo.disconnect(); } });
  mo.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
  window.__stop = () => { on = false; };
  (function tick(t) { window.__gaps.push(t - last); last = t; if (on) requestAnimationFrame(tick); })(last);
  new PerformanceObserver(l => l.getEntries().forEach(e => window.__tasks.push(e.duration))).observe({type: 'longtask'}); }"""
STATE = """() => { const c = document.getElementById('glyphField');
  const badVideos = [...document.querySelectorAll('video')].filter(v => {
    const cs = getComputedStyle(v), r = v.getBoundingClientRect();
    return cs.display !== 'none' && r.width > 4 && (cs.filter.includes('url(') || cs.mixBlendMode !== 'normal');
  }).length;
  const opaqueMarks = [];
  for (const s of document.querySelectorAll('[data-mark]')) {
    if (getComputedStyle(s).display === 'none') continue;
    const p = s.querySelector('.mark-poster');
    if (!p || !p.complete || !p.naturalWidth) opaqueMarks.push(s.dataset.mark + ':poster');
    if (s.classList.contains('is-video-live')) {
      const cv = s.querySelector('.mark-canvas');
      if (cv) {
        const w = cv.width, h = cv.height, pts = [[2,2],[w-3,2],[2,h-3],[w-3,h-3]];
        const gl = cv.getContext('webgl'), ctx = gl ? null : cv.getContext('2d');
        let maxA = 0;
        if (gl) {
          const px = new Uint8Array(4);
          for (const [x, y] of pts) { gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[3] > maxA) maxA = px[3]; }
        } else if (ctx) {
          for (const [x, y] of pts) { const a = ctx.getImageData(x, y, 1, 1).data[3]; if (a > maxA) maxA = a; }
        }
        if (maxA > 0) opaqueMarks.push(s.dataset.mark + ':cornerA=' + maxA);
      }
    }
  }
  return {field: !!c && getComputedStyle(c).display !== 'none',
          ink: [...document.querySelectorAll('.section-title')].every(h => getComputedStyle(h).backgroundImage.includes('glyph-ink')),
          menuClosed: document.getElementById('theme-menu').hidden,
          checked: document.querySelector('.theme-option[aria-checked="true"]')?.dataset.theme,
          apply_ms: window.__applied === null ? null : Math.round(window.__applied),
          bad_videos: badVideos, opaque_marks: opaqueMarks,
          late_art: performance.getEntriesByType('resource').filter(e => /hero-ankh|glyph-ink|heart-pulse-|hero-pastel-|hero-basalt-alpha|hero-parchment-alpha/.test(e.name) && e.startTime > window.__t0 && e.transferSize > 0)
            .map(e => e.name.split('/').pop())}; }"""

fails, report = [], {"base": BASE, "served": SERVED, "identity": "matched", "blocked": blocks, "switches": []}
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome" if use_chrome else None, args=["--enable-gpu-rasterization"])
    gpu = b.new_browser_cdp_session().send("SystemInfo.getInfo")["gpu"]
    report["browser"] = {"channel": "chrome" if use_chrome else "chromium", "version": b.version,
                         "renderer": gpu["auxAttributes"].get("glRenderer"),
                         "raster": gpu["featureStatus"].get("rasterization")}
    print("Rendering backend", report["browser"], flush=True)
    for run in range(RUNS):
        pg = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: errs.append(f"console: {m.text}") if m.type == "error" else None)
        for s in blocks:
            pg.route(f"**/*{s}*", lambda r: r.abort())
        pg.goto(BASE + "/", wait_until="networkidle"); pg.wait_for_timeout(1500)
        for step in ORDER:
            theme = step.split(":")[-1]
            if step.startswith("quick:"):
                option = pg.locator(f'.theme-quick[data-theme="{theme}"]').first
            else:
                pg.click("#theme-toggle")                     # the real dropdown: open, then pick
                option = pg.locator(f'.theme-option[data-theme="{theme}"]').first
            pg.evaluate(PROBE, CLASS[theme])
            option.click()
            pg.wait_for_function(f"() => document.documentElement.classList.contains('{CLASS[theme]}')", timeout=5000)
            pg.wait_for_function("() => !document.documentElement.classList.contains('is-theme-wipe')", timeout=5000)
            pg.wait_for_timeout(250)
            pg.evaluate("() => window.__stop()")
            gaps = pg.evaluate("() => window.__gaps.slice(1)"); tasks = pg.evaluate("() => window.__tasks")
            st = pg.evaluate(STATE)
            row = {"run": run, "to": step, "max_gap_ms": round(max(gaps or [0]), 1),
                   "frames": len(gaps), "long_tasks_ms": [round(t) for t in tasks], **st}
            report["switches"].append(row)
            want = EXPECT[theme]
            if not st["menuClosed"] or st["checked"] != theme:
                fails.append(f"run {run} -> {theme}: menu open={not st['menuClosed']}, checked={st['checked']}")
            if (st["field"], st["ink"]) != want:
                fails.append(f"run {run} -> {theme}: field={st['field']} ink={st['ink']}, expected {want}")
            if st["bad_videos"]:
                fails.append(f"run {run} -> {theme}: visible <video> uses SVG filter/mix-blend-mode ({st['bad_videos']})")
            if st["opaque_marks"]:
                fails.append(f"run {run} -> {theme}: hero mark alpha/poster failure: {st['opaque_marks']}")
            if st["late_art"]: fails.append(f"run {run} -> {step}: theme art fetched after the click: {st['late_art']}")
            if theme != "retro" and (st["apply_ms"] is None or st["apply_ms"] > MAX_APPLY):
                fails.append(f"run {run} -> {step}: applied after {st['apply_ms']} ms > {MAX_APPLY}")
            if row["max_gap_ms"] > MAX_GAP: fails.append(f"run {run} -> {theme}: frame gap {row['max_gap_ms']} ms > {MAX_GAP}")
            if tasks and max(tasks) > MAX_TASK: fails.append(f"run {run} -> {theme}: long task {max(tasks):.0f} ms > {MAX_TASK}")
        pg.goto(BASE + "/forge-notebook/", wait_until="networkidle"); pg.wait_for_timeout(800)
        fails += [f"run {run}: {e}" for e in errs]
        pg.close()
    b.close()

if not blocks:
    d = subprocess.run([sys.executable, str(ROOT / "scripts/check_svg_diagrams.py"), BASE + "/forge-notebook/"] + (["--chrome"] if use_chrome else []),
                       capture_output=True, text=True)
    report["diagrams"] = d.stdout.strip().splitlines()[-1] if d.stdout.strip() else d.stderr[-200:]
    if d.returncode: fails.append("diagrams: " + report["diagrams"])

o = subprocess.run([sys.executable, str(ROOT / "scripts/check_set_order.py"), str(ROOT / "bvby-ash/index.html")],
                   capture_output=True, text=True)
report["set_order"] = o.stdout.strip()
if o.returncode: fails.append("bvby-ash card order: " + report["set_order"])

h = subprocess.run([sys.executable, str(ROOT / "scripts/check_hero_order.py"), str(ROOT / "index.html")],
                   capture_output=True, text=True)
report["hero_order"] = h.stdout.strip() or h.stderr[-200:]
if h.returncode: fails.append("homepage button order: " + report["hero_order"])

sc = subprocess.run([sys.executable, str(ROOT / "scripts/check_section_cards.py"), str(ROOT / "index.html")],
                    capture_output=True, text=True)
report["section_cards"] = sc.stdout.strip() or sc.stderr[-200:]
if sc.returncode: fails.append("homepage section cards: " + report["section_cards"])

rc = subprocess.run([sys.executable, str(ROOT / "scripts/check_reads_covers.py")],
                    capture_output=True, text=True)
report["reads_covers"] = rc.stdout.strip() or rc.stderr[-200:]
if rc.returncode: fails.append("reads covers: " + report["reads_covers"])

if not blocks:
    sw = subprocess.run([sys.executable, str(ROOT / "scripts/check_sw_freshness.py")] + (["--chrome"] if use_chrome else []),
                        capture_output=True, text=True)
    report["sw_freshness"] = sw.stdout.strip() or sw.stderr[-200:]
    if sw.returncode: fails.append("sw freshness: " + report["sw_freshness"])

    he = subprocess.run([sys.executable, str(ROOT / "scripts/check_home_efficiency.py")] + (["--chrome"] if use_chrome else []),
                        capture_output=True, text=True)
    report["home_efficiency"] = he.stdout.strip() or he.stderr[-200:]
    if he.returncode: fails.append("home efficiency: " + report["home_efficiency"])

e = subprocess.run([sys.executable, str(ROOT / "scripts/check_embeds.py"), str(ROOT / "bvby-ash/index.html")],
                   capture_output=True, text=True)
report["embeds"] = e.stdout.strip() or e.stderr[-200:]
if e.returncode: fails.append("bvby-ash embeds: " + report["embeds"])

m = subprocess.run([sys.executable, str(ROOT / "scripts/build_min.py"), "--check"],
                   capture_output=True, text=True)
report["min_assets"] = m.stdout.strip() or m.stderr[-200:]
if m.returncode: fails.append("min assets: " + report["min_assets"])

by = {}
for r in report["switches"]: by.setdefault(r["to"], []).append(r)
for t, rs in by.items():
    g = [r["max_gap_ms"] for r in rs]; a = [r["apply_ms"] or 0 for r in rs]
    print(f"switch -> {t:16s} max frame gap median {statistics.median(g):6.1f} ms  (runs: {', '.join(f'{x:.0f}' for x in g)})"
          f"  applied median {statistics.median(a):5.0f} ms")
allt = [t for r in report["switches"] for t in r["long_tasks_ms"]]
print(f"long tasks during switches: {len(allt)}, max {max(allt) if allt else 0} ms")
sha = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
dirty = bool(subprocess.run(["git", "-C", str(ROOT), "status", "--porcelain", "--untracked-files=no"], capture_output=True, text=True).stdout.strip())
report.update(commit=sha, dirty=dirty, ok=not fails, fails=fails)
if not blocks:
    out = ROOT / ".verify"; out.mkdir(exist_ok=True); (out / f"{sha}.json").write_text(json.dumps(report, indent=1))
for f in fails: print("FAIL", f)
print(("VERIFY OK" if not fails else f"VERIFY FAIL ({len(fails)})") + f" for {sha[:7]}{' (dirty tree: not a merge pass)' if dirty else ''}")
sys.exit(0 if not fails and not dirty or blocks else 1)
