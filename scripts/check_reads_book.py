"""Checks the /reads/ book the way a reader uses it. Exit 1 on any problem.

check_page_layout.py sees only the spread a page load ends on; this one turns every page. In every theme of the
dropdown x desktop, small desktop, tablet and phone widths it walks the whole book with the Next button and fails when
on any page (and on the cover and the flat "All" sheet):
  - two pieces of text overlap, text is clipped or leaves its page, a page is taller than the book, or the window
    scrolls sideways (also sampled in the middle of a page turn);
  - text has under 4.5:1 contrast with its paper, cover or button;
  - a button is under 44 x 32 px.
Once per width it also checks behaviour: every book of shelf.json is met exactly once while walking and once in All;
closed pages are out of the accessibility tree; arrow keys, clicks on the pages, swipes (touch widths) and the contents
links turn the book; every #shelf link opens at its shelf; reduced motion runs no animation; there is no form field.

    python3 scripts/check_reads_book.py [--quick] [--chrome] [--shots DIR]
--quick: three themes. --chrome: the installed Chrome instead of Playwright's Chromium.
All covers must load from local same-origin WebP files (reads/covers/*.webp); any external request fails.
"""
import functools, http.server, json, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
argv = sys.argv[1:]
shots = Path(argv[argv.index("--shots") + 1]) if "--shots" in argv else None
BOOKS = json.loads((ROOT / "reads/shelf.json").read_text())["books"]
WIDTHS = ((1440, 900), (1024, 768), (768, 1024), (390, 844), (360, 740))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
ORIGIN = f"http://127.0.0.1:{httpd.server_address[1]}"
URL = f"{ORIGIN}/reads/"

LAYOUT = r"""() => {
  const out = [], root = document.querySelector('.reads'), vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) out.push('sideways scroll');
  const shown = (e) => e.checkVisibility({ visibilityProperty: true });
  const name = (e) => `"${e.textContent.trim().slice(0, 30)}"`;
  const lum = (c) => { const f = c.slice(0, 3).map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const grounds = (e) => { // every opaque colour the text can sit on: the first painted background up the tree, gradient stops included
    for (; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e), c = rgb(s.backgroundColor);
      if (s.backgroundColor !== 'transparent' && (c.length < 4 || c[3] > .95)) return [c];
      const stops = (s.backgroundImage.match(/rgb\([^)]+\)/g) || []).map(rgb);
      if (stops.length) return stops;
    }
    return [];
  };
  const leaves = [...root.querySelectorAll('*')].filter((e) => shown(e) && !e.closest('[aria-hidden=true]') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const boxes = leaves.map((e) => {
    const half = parseFloat(getComputedStyle(e).fontSize) * .42 * (e.closest('.reads').getBoundingClientRect().width / e.closest('.reads').offsetWidth);
    const rects = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; })
      .filter((q) => q.width > 1).map((q) => { const c = (q.top + q.bottom) / 2; return { left: q.left, right: q.right, top: c - half, bottom: c + half }; });
    return { e, rects };
  });
  boxes.forEach(({ e, rects }, i) => {
    const page = e.closest('.page, .cover, button'), p = page && page.getBoundingClientRect();
    for (const q of rects) {
      if (q.left < -1 || q.right > vw + 1) { out.push(`off screen: ${name(e)}`); break; }
      if (p && (q.left < p.left || q.right > p.right + 1 || q.top < p.top - 1 || q.bottom > p.bottom + 1)) { out.push(`leaves its page or button: ${name(e)}`); break; }
    }
    const s = getComputedStyle(e);
    if (s.overflowX !== 'visible' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) out.push(`clipped: ${name(e)}`);
    if (e.closest('.page, .cover, button')) {
      const ink = lum(rgb(s.color)), g = grounds(e).map(lum);
      const worst = Math.min(...g.map((b) => (Math.max(ink, b) + .05) / (Math.min(ink, b) + .05)));
      if (!g.length) out.push(`no ground found: ${name(e)}`); else if (worst < 4.5) out.push(`contrast ${worst.toFixed(2)}: ${name(e)} in .${e.className || e.tagName}`);
    }
    for (const b of boxes.slice(i + 1)) if (rects.some((a) => b.rects.some((q) => Math.min(a.right, q.right) - Math.max(a.left, q.left) > 2 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 2)))
      out.push(`text on text: ${name(e)} / ${name(b.e)}`);
  });
  const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  root.querySelectorAll('button').forEach((b) => { if (!shown(b)) return; const r = b.getBoundingClientRect(); if (r.width < 44 * zoom || r.height < 32) out.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${name(b)}`); });
  return out;
}"""
TITLES = "() => [...document.querySelectorAll('.reads .entry-title')].filter((e) => e.checkVisibility({visibilityProperty: true})).map((e) => e.textContent.replace(/\\s+/g, ' ').trim())"
IDLE = "() => !document.querySelector('.is-turning') && !document.getElementById('reads-body').hidden"
WHERE = "() => document.getElementById('where').textContent"
fails, views = [], 0

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome" if "--chrome" in sys.argv else None)
    def load(w, h, theme=None, frag="", motion="reduce", wait=True):
        ctx = browser.new_context(viewport={"width": w, "height": h}, reduced_motion=motion, has_touch=w < 1024)
        pg = ctx.new_page()
        def guard_origin(route):
            u = route.request.url
            if u.startswith(ORIGIN + "/") or u.startswith("data:") or u.startswith("blob:"):
                route.continue_()
            else:
                fails.append(f"[{w}px {frag}] external network request blocked: {u}")
                route.abort()
        pg.route("**/*", guard_origin)
        pg.on("pageerror", lambda e: fails.append(f"[{w}px] page error: {e}"))
        pg.on("console", lambda m: fails.append(f"[{w}px {frag}] console {m.type}: {m.text}")
              if m.type == "error" or (m.type == "warning" and "preloaded" in m.text) else None)
        if theme: pg.add_init_script(f"localStorage.setItem('lovespark-theme', '{theme}')")
        pg.goto(URL + frag); pg.wait_for_function(IDLE); pg.evaluate("document.fonts.ready")
        return pg
    def want(ok, msg):
        if not ok: fails.append(msg)

    probe = load(1440, 900)
    themes = probe.eval_on_selector_all("#theme-menu .theme-option", "e => e.map(x => x.dataset.theme)")
    if "--quick" in argv: themes = ["kr-seoul", "basalt", "parchment"]
    tabs = probe.eval_on_selector_all("#ribbons button", "e => e.map(x => x.dataset.go)")
    probe.context.close()
    expect = sorted(" ".join(b["title"].split()) for b in BOOKS)

    for w, h in WIDTHS:
        for t in themes:
            pg = load(w, h, t); tag = f"[{w}px · {t}]"
            pg.click("#prev")                                   # reduced motion lands on page 1; start from the cover
            if w < 1024 and "Closed" not in pg.evaluate(WHERE): pg.click("#prev")
            want(pg.evaluate(WHERE) == "Closed", f"{tag} Back does not close the book")
            met = []
            for n in range(60):
                fails += [f"{tag} {pg.evaluate(WHERE)}: {m}" for m in pg.evaluate(LAYOUT)]; views += 1
                met += pg.evaluate(TITLES)
                if shots: pg.screenshot(path=shots / f"reads-{t}-{w}-{n:02d}.png")
                if pg.get_attribute("#next", "aria-disabled") == "true": break
                pg.click("#next")
            want(sorted(met) == expect, f"{tag} walking the book met {len(met)} books, shelf.json has {len(expect)}")
            pg.click("#ribbons [data-go=all]")
            fails += [f"{tag} All: {m}" for m in pg.evaluate(LAYOUT)]; views += 1
            want(sorted(pg.evaluate(TITLES)) == expect, f"{tag} All does not show every book once")
            if shots: pg.screenshot(path=shots / f"reads-{t}-{w}-all.png", full_page=True)
            pg.context.close()

        # behaviour, once per width
        tag = f"[{w}px]"
        for s in [x for x in tabs if x not in ("contents", "all")]:
            pg = load(w, h, frag="#" + s)
            want(pg.get_attribute(f"#ribbons [data-go={s}]", "aria-pressed") == "true", f"{tag} #{s} does not open at its shelf")
            pg.wait_for_function("""() => {
                const imgs = [...document.querySelectorAll('.page.is-on .entry-cover img')];
                return imgs.every(i => i.complete && i.naturalWidth >= 50 && i.naturalHeight >= 50);
            }""", timeout=5000)
            bad_imgs = pg.evaluate("""() => [...document.querySelectorAll('.page.is-on .entry-cover img')]
                .filter(i => !i.complete || i.naturalWidth < 50 || !i.currentSrc.includes('/reads/covers/'))
                .map(i => i.currentSrc || i.src)""")
            want(not bad_imgs, f"{tag} #{s} visible covers failed or non-local: {bad_imgs}")
            pg.context.close()
        pg = load(w, h)
        want(not pg.evaluate("document.querySelector('.book').getAnimations({subtree: true}).length"), f"{tag} reduced motion still animates")
        want(not pg.evaluate("document.querySelector('.reads').querySelectorAll('input, textarea, form, [contenteditable]').length"), f"{tag} the page has something to write in")
        pg.click("#ribbons [data-go=reading]"); tree = pg.locator("#book").aria_snapshot()
        last = [b["title"].split(":")[0] for b in BOOKS if b["status"] == "finished"][-1]
        want("heading \"Currently reading\"" in tree and "list" in tree, f"{tag} the open page has no heading or list in the accessibility tree")
        want(last not in tree, f"{tag} a closed page is in the accessibility tree")
        a = pg.evaluate(WHERE); pg.keyboard.press("ArrowRight"); b = pg.evaluate(WHERE)
        want(a != b, f"{tag} ArrowRight does not turn"); pg.keyboard.press("ArrowLeft")
        want(pg.evaluate(WHERE) == a, f"{tag} ArrowLeft does not turn back")
        box = pg.locator("#book").bounding_box(); y = box["y"] + 60
        pg.mouse.click(box["x"] + box["width"] - 12, y); want(pg.evaluate(WHERE) == b, f"{tag} a click on the right does not turn")
        pg.mouse.click(box["x"] + 14, y); want(pg.evaluate(WHERE) == a, f"{tag} a click on the left does not turn back")
        if w < 1024:
            pg.evaluate("""() => { const b = document.getElementById('book'), f = (t, x) => b.dispatchEvent(new PointerEvent(t, {bubbles: true, isPrimary: true, pointerType: 'touch', clientX: x, clientY: 300}));
              f('pointerdown', 250); f('pointerup', 150); }""")
            want(pg.evaluate(WHERE) == b, f"{tag} a swipe does not turn")
        pg.click("#ribbons [data-go=contents]"); pg.click(".toc [data-go=want]")
        want(pg.evaluate(WHERE).startswith("Up next"), f"{tag} the contents link does not open its shelf")
        want(pg.evaluate("document.activeElement.textContent") == "Up next", f"{tag} focus is lost after a contents link")
        pg.context.close()

        # turning a phone sideways re-binds the book at another page size: same shelf, every book still there
        if w < 600:
            pg = load(w, h); pg.click("#ribbons [data-go=finished]")
            pg.set_viewport_size({"width": h, "height": w}); pg.wait_for_timeout(200)
            want(pg.evaluate(WHERE).startswith("Finished"), f"{tag} rotating the phone loses the shelf: {pg.evaluate(WHERE)}")
            want(pg.evaluate("document.querySelectorAll('#book .entry').length") == len(BOOKS), f"{tag} rotating the phone loses books")
            pg.context.close()

        # motion: the book opens by itself, and nothing sticks out sideways in the middle of a turn
        pg = load(w, h, motion="no-preference")
        pg.wait_for_function("() => document.getElementById('where').textContent !== 'Closed'", timeout=6000)
        for d in ("", "#next", "#next", "#prev"):
            if d: pg.click(d)
            for _ in range(5):
                wide = pg.evaluate("() => { scrollTo({left: 999, top: scrollY, behavior: 'instant'}); const x = scrollX; return [document.documentElement.scrollWidth - document.documentElement.clientWidth, x]; }")
                want(wide[0] <= 1 and wide[1] == 0, f"{tag} sideways scroll during a turn: {wide}"); pg.wait_for_timeout(90)
        pg.wait_for_function(IDLE); n = pg.evaluate("document.querySelectorAll('.book > .page.is-on').length")
        want(n == (2 if w >= 1024 else 1), f"{tag} {n} pages open after the turns")
        pg.click("#next"); pg.click("#next"); pg.click("#next"); pg.wait_for_function(IDLE)   # faster than the animation
        n = pg.evaluate("document.querySelectorAll('.book > .page.is-on').length")
        want(n == (2 if w >= 1024 else 1), f"{tag} {n} pages open after three fast turns")
        pg.context.close()
    browser.close()

for f in dict.fromkeys(fails): print("FAIL", f)
print(f"{views} book views checked ({len(themes)} themes x {len(WIDTHS)} widths, every page): {len(fails)} problems")
sys.exit(1 if fails else 0)
