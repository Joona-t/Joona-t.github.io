"""Layout check for HTML pages with their own theme and font pickers (the Bvby Ash page by default). Exit 1 on any problem.

For every theme button ([data-set-theme], each option of the home page's theme dropdown, or of a select#theme) and every font option (#fontPick) at 2560, 1920, 1280, 1024, 768, 390 and 360 px
wide, it scrolls the
whole page (so lazy images load) and fails when:
  1. the page scrolls sideways (2026-11-22: the first Bvby Ash draft was 407 px wide on a 390 px phone);
  2. two pieces of text overlap (text on text);
  3. text spills out of its own box (scrollWidth past clientWidth) or off the screen;
  4. an image fails to load;
  5. an animated strip marked data-check-full="<item selector>" has an empty stretch at either end at any sampled moment
     (2026-11-22: the Claudio conga bar was only filled to ~1100 px; at 1920 px its right 795 px were empty).
Every theme and font is read from the page, so a new one is covered without editing this file.

Usage: python3 scripts/check_page_layout.py [path-under-repo, default bvby-ash/] [--shots DIR] [--quick] [--chrome]
  --chrome uses the installed Chrome, for a machine without Playwright's own Chromium.
Needs Playwright (the framework Python 3.13 on the MacBook has it).
"""
import functools, http.server, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
argv = sys.argv[1:]
shots = argv[argv.index("--shots") + 1] if "--shots" in argv else None
args = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or argv[i - 1] != "--shots")]
page_path = (args[0] if args else "bvby-ash/").lstrip("/")
WIDTHS = ((2560, 1200), (1920, 1080), (1280, 900), (1024, 768), (768, 1024), (390, 844), (360, 740))
# --quick: desktop, tablet and phone only, for tuning loops (~3 min on the home page instead of ~10). The full seven
# widths stay the pre-merge gate (Joona, 2026-12-03: changes were taking too long).
if "--quick" in sys.argv: WIDTHS = ((1440, 900), (768, 1024), (390, 844))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128   # default backlog 5 resets Chromium's parallel connections
httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{httpd.server_address[1]}/{page_path}"

IMAGES = r"""async () => {  // every image must decode; a fresh load each, so a lazy or half-loaded one is not a false alarm
  const bad = [];
  await Promise.all([...document.images].map(async (img) => {
    const t = new Image(); t.src = img.currentSrc || img.src;
    try { await t.decode(); } catch (e) { bad.push(`image failed: ${img.getAttribute("src")}`); }
  }));
  return bad;
}"""

STRIPS = r"""() => [...document.querySelectorAll("[data-check-full]")].map((bar) => {
  const b = bar.getBoundingClientRect(), kids = [...bar.querySelectorAll(bar.dataset.checkFull)].map((e) => e.getBoundingClientRect());
  if (!kids.length) return [bar.className, Math.round(b.width)];
  const left = Math.min(...kids.map((r) => r.left)), right = Math.max(...kids.map((r) => r.right));
  return [bar.className, Math.round(Math.max(left - b.left, b.right - right))];
})"""

JS = r"""() => {
  const out = [], vw = document.documentElement.clientWidth;
  scrollTo(9999, scrollY); const sx = scrollX; scrollTo(0, scrollY);   // can the page actually be moved sideways?
  const sw = document.documentElement.scrollWidth;
  if (sw > vw + 1 || sx > 0) out.push(`sideways scroll: page is ${sw}px wide in a ${vw}px window`);
  // a fixed full-screen canvas (the glyph field) must cover the whole window: under the desktop CSS zoom it was sized
  // from innerWidth in layout px and covered only 75% of it (2026-12-07)
  for (const c of document.querySelectorAll("canvas")) {
    if (getComputedStyle(c).position !== "fixed" || (c.checkVisibility && !c.checkVisibility())) continue;
    const r = c.getBoundingClientRect(), vh = innerHeight;
    if (r.width < vw * 0.5 && r.height < vh * 0.5) continue;   // a small fixed canvas is not a backdrop
    if (r.left > 1 || r.top > 1 || r.right < vw - 1 || r.bottom < vh - 1)
      out.push(`full-screen canvas #${c.id} covers ${Math.round(r.width)}x${Math.round(r.height)} of a ${vw}x${vh} window`);
  }
  // checkVisibility() is also false inside a closed <details> (its content is content-visibility: hidden, so computed
  // display/visibility still read as shown): the home page's collapsed panels were 2,400+ false text-on-text flags.
  const visible = (el) => { const s = getComputedStyle(el); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05
    && (!el.checkVisibility || el.checkVisibility())
    && !(el.clientWidth <= 1 && el.clientHeight <= 1 && s.overflow === "hidden"); };  // screen-reader-only text (1px clip)
  // text leaves: elements with their own non-blank text node
  const leaves = [...document.body.querySelectorAll("*")].filter((el) =>
    !el.closest("svg, canvas, script, style, .skip-link, [aria-hidden='true']") && visible(el) &&
    [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const boxes = leaves.map((el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    // a line's client rect is the font's whole ascent+descent box, which overlaps the next line under a tight
    // line-height without any ink touching; keep the glyph core (centre +- 0.42 em) for the text-on-text test
    const half = parseFloat(getComputedStyle(el).fontSize) * 0.42;
    // clip to every ancestor that hides its overflow: a line-clamped quote's hidden lines are never painted
    // (2026-12-04: Depth Feed's 3-line HN quote was flagged on top of the buttons below its clamp box)
    const clips = [];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.overflowX !== "visible" || cs.overflowY !== "visible") clips.push(e.getBoundingClientRect());
    }
    const rects = [...r.getClientRects()].filter((q) => q.width > 1 && q.height > 1).map((q) => {
      const c = (q.top + q.bottom) / 2; let x = { left: q.left, right: q.right, top: c - half, bottom: c + half };
      for (const k of clips) x = { left: Math.max(x.left, k.left), right: Math.min(x.right, k.right),
                                   top: Math.max(x.top, k.top), bottom: Math.min(x.bottom, k.bottom) };
      return x;
    }).filter((x) => x.right - x.left > 1 && x.bottom - x.top > 1);
    return { el, rects };
  });
  const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""} "${el.textContent.trim().slice(0, 28)}"`;
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    for (const q of a.rects) if (q.left < -1 || q.right > vw + 1) { out.push(`off screen: ${name(a.el)}`); break; }
    const s = getComputedStyle(a.el);
    if (a.el.scrollWidth > a.el.clientWidth + 1 && a.el.clientWidth > 0 && s.display !== "inline" && s.overflowX !== "visible")
      out.push(`text spills out of its box: ${name(a.el)} (${a.el.scrollWidth} > ${a.el.clientWidth})`);
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const hit = a.rects.some((p) => b.rects.some((q) =>
        Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2));
      if (hit) out.push(`text on text: ${name(a.el)} / ${name(b.el)}`);
    }
  }
  return out;
}"""

MENU = r"""() => {
  const out = [], vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  const m = document.getElementById("theme-menu");
  if (!m || m.hidden) return ["menu did not open"];
  for (const o of m.querySelectorAll(".theme-option")) {
    const r = o.getBoundingClientRect(), label = o.textContent.trim();
    if (r.left < 0 || r.right > vw || r.top < 0 || r.bottom > vh) out.push(`option off screen: "${label}"`);
    if (o.scrollWidth > o.clientWidth + 1) out.push(`option text clipped: "${label}" (${o.scrollWidth} > ${o.clientWidth})`);
    if (r.height > 48) out.push(`option wraps to two lines: "${label}" (${Math.round(r.height)}px tall)`);
  }
  return out;
}"""

fails, combos = [], 0
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome" if "--chrome" in sys.argv else None)
    probe = browser.new_page(); probe.goto(URL)
    themes = probe.eval_on_selector_all("[data-set-theme]", "els => els.map(e => e.dataset.setTheme)") or [""]
    # The home page's theme dropdown (#theme-toggle opens #theme-menu of .theme-option[data-theme]) counts too.
    menu = probe.eval_on_selector_all("#theme-menu .theme-option", "els => els.map(e => e.dataset.theme)")
    if menu: themes = menu
    picker = probe.eval_on_selector_all("select#theme option", "els => els.map(e => e.value)")  # a <select> theme picker (Depth Feed)
    if picker and not menu: themes = picker
    fonts = probe.eval_on_selector_all("#fontPick option", "els => els.map(e => e.value)") or [""]
    probe.close()
    for w, h in WIDTHS:
        page = browser.new_page(viewport={"width": w, "height": h}, reduced_motion="no-preference")  # motion on: the animated Claudios are what overflowed
        errors = []
        page.on("pageerror", lambda e: errors.append(f"page error: {e}"))
        page.goto(URL, wait_until="networkidle")
        for y in range(0, page.evaluate("document.body.scrollHeight") + h, h // 2):  # load lazy images
            page.evaluate(f"scrollTo(0, {y})"); page.wait_for_timeout(60)
        page.wait_for_load_state("networkidle")
        # Back to the top instantly and let finite entrance animations settle: the site sets
        # scroll-behavior: smooth, so a plain scrollTo(0, 0) was still gliding when the checks ran and the sticky
        # header was measured on top of mid-page text (and cards caught mid fade-in), 2026-12-05 on /reads/.
        # finish() jumps each finite animation to its end at once (waiting on .finished hung on paused ones).
        page.evaluate("""() => { scrollTo({ top: 0, left: 0, behavior: 'instant' });
          for (const a of document.getAnimations()) {
            const t = a.effect && a.effect.getComputedTiming();
            if (t && t.iterations !== Infinity) { try { a.finish(); } catch (e) {} }
          } }""")
        fails += [f"[{w}px] {m}" for m in page.evaluate(IMAGES)]
        if menu:  # the open dropdown: every option on screen and on one line, with the menu at the top of the page
            page.click("#theme-toggle"); page.wait_for_timeout(150)
            for msg in page.evaluate(MENU): fails.append(f"[{w}px · open theme menu] {msg}")
            page.keyboard.press("Escape")
        for t in themes:
            if t and menu:
                page.click("#theme-toggle"); page.click(f"#theme-menu .theme-option[data-theme='{t}']")
                page.wait_for_function("() => !document.documentElement.classList.contains('is-theme-wipe')")
            elif t and picker: page.select_option("select#theme", t)
            elif t: page.click(f"[data-set-theme='{t}']")
            for f in fonts:
                if f: page.select_option("#fontPick", f)          # a page without a font picker has one font
                page.evaluate("document.fonts.ready"); page.wait_for_timeout(150)
                combos += 1
                widest, gaps = 0, {}
                for _ in range(10):  # animated art moves: sample about three seconds for the worst moment
                    widest = max(widest, page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"))
                    for name, gap in page.evaluate(STRIPS): gaps[name] = max(gaps.get(name, 0), gap)
                    page.wait_for_timeout(300)
                for name, gap in gaps.items():
                    if gap > 120:  # more than one Claudio and its gap missing
                        fails.append(f"[{w}px · {t or 'default'} · {f or 'theme font'}] strip not full: .{name} has {gap}px empty at an end")
                if widest > 1: fails.append(f"[{w}px · {t or 'default'} · {f or 'theme font'}] sideways scroll: up to {widest}px wider than the window while animating")
                for msg in page.evaluate(JS):
                    fails.append(f"[{w}px · {t or 'default'} · {f or 'theme font'}] {msg}")
                if shots and f == "":
                    page.screenshot(path=f"{shots}/{page_path.strip('/').replace('/', '_') or 'home'}-{t}-{w}.png", full_page=True)
        fails += [f"[{w}px] {e}" for e in errors]
        page.close()
    browser.close()

for msg in fails: print("FAIL", msg)
print(f"{combos} combinations checked ({len(themes)} themes x {len(fonts)} fonts x {len(WIDTHS)} widths): {len(fails)} problems")
sys.exit(1 if fails else 0)
