#!/usr/bin/env python3
"""Checks for lovespark.love/studio/ (en) and /studio/ja/ that the generic layout check cannot make. Exit 1 on any problem.

For both languages at 1440x900, 1280x720, 1024x768, 768x1024, 390x844, 360x740 and 320x640 (phones with touch):
  1. the silk's box and every piece of text never overlap (Joona's rule: no art over text);
  2. every link, button and focusable name is at least 44 x 44 px and 8 px from the next one;
  3. every text passes WCAG AA contrast (4.5:1, 3:1 for large text) on all the store tints, not just the one showing;
  4. at 1440x900 and 1280x720 the whole first view (sentence, store names and lines, silk and its caption) is on screen;
  5. each store really dyes the silk: the cloth's mean colour moves after a hover, after keyboard focus and, on
     touch, after scrolling a store to the middle of the screen;
  6. with reduced motion the cloth holds still and a print switches at once; the pause button stops the cloth;
  7. no console errors, no failed or external requests, no sideways scroll;
  8. every href in data/studio.json is in the page, and every Latin letter is drawn in Gowun Dodum (no fallback);
  9. the first view is under 400 KB before the folds and the full prints load (lazy pictures below the fold are
     reported apart: Chrome fetches them early, at low priority);
 10. one left edge (at 1440 and 390): the logo's ink, the sentence, each store name's stem, the active name's line and
     every description start on the same pixel column, within 1 px, measured on the rendered page;
 11. every cutout in studio/shelf/ is fully transparent on its outermost rows and columns (no shadow cut off in a
     hard line), and has no fringe: composited on each tint, no edge pixel is lighter than both the
     tint and the object beside it by a visible margin (a white halo from a backdrop that was not un-mixed).

  python3 scripts/check_studio.py                 # the checks
  python3 scripts/check_studio.py --seed overlap  # proof: slide the silk over the text; must FAIL
  python3 scripts/check_studio.py --seed contrast # proof: a quiet ink that fails on the tints; must FAIL
  python3 scripts/check_studio.py --seed align    # proof: the round 1 names (no side-bearing pull); must FAIL
  python3 scripts/check_studio.py --seed fringe   # proof: a 2 px white halo on every cutout; must FAIL
  python3 scripts/check_studio.py --seed scarves  # proof: cramped tiles, and the last five do nothing; must FAIL
  python3 scripts/check_studio.py --stills        # capture studio/prints/<id>-still.webp from the live silk
  python3 scripts/check_studio.py --shots DIR     # also save screenshots
  --quick: 1440x900 and 390x844 only, English only. --size WxH: one size only.
Uses the installed Chrome, headless (never a visible window). Needs Playwright and Pillow.
"""
import functools, http.server, io, json, re, sys, threading
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data" / "studio.json").read_text(encoding="utf-8"))
argv = sys.argv[1:]
SEED = argv[argv.index("--seed") + 1] if "--seed" in argv else ""
SHOTS = Path(argv[argv.index("--shots") + 1]) if "--shots" in argv else None
SIZES = ((1440, 900), (1280, 720), (1024, 768), (768, 1024), (390, 844), (360, 740), (320, 640))
LANGS = ("en", "ja")
if "--quick" in argv: SIZES, LANGS = ((1440, 900), (390, 844)), ("en",)
if "--size" in argv: SIZES = (tuple(int(v) for v in argv[argv.index("--size") + 1].split("x")),)
FIRST_VIEW = {(1440, 900), (1280, 720)}
ROOM = "#FFFDFE"                                # the room while a scarf is chosen
TINTS = [s["tint"] for s in DATA["stores"]] + [ROOM]
SCARVES = DATA["scarves"]

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
HOST = f"http://127.0.0.1:{httpd.server_address[1]}"
URL = {"en": f"{HOST}/studio/", "ja": f"{HOST}/studio/ja/"}

SEEDS = {  # real kinds of defect, injected to prove the checks catch them
    "overlap": ".silk{transform:translateX(-38vw)}",
    "contrast": ":root{--quiet:#A98BA0 !important}",
    "align": ".store-name a,.store-soon{margin-left:0 !important}",
    "fringe": "",
    "scarves": ".silk-tiles{gap:3px!important}",
}
SEED_JS = {  # the last five tiles swallow their clicks and keys, as a broken handler would
    "scarves": "addEventListener('DOMContentLoaded',()=>{document.querySelectorAll('.silk-tile').forEach((b,i)=>{if(i>4)"
               "for(const k of ['click','keydown'])b.addEventListener(k,e=>{e.stopImmediatePropagation()},true)})})",
}

LIVE = "() => { const v = document.querySelector('.silk-view'); return !!v && !v.hidden && v.width > 0; }"

GEOMETRY = r"""(tints) => {
  const out = [], vw = document.documentElement.clientWidth, vh = innerHeight;
  if (document.documentElement.scrollWidth > vw + 1) out.push(`sideways scroll: ${document.documentElement.scrollWidth}px in ${vw}px`);
  const shown = (el) => { const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && (!el.checkVisibility || el.checkVisibility()); };
  const leaves = [...document.body.querySelectorAll('*')].filter((el) => !el.closest('script,style,svg,.skip') && shown(el) &&
    [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const text = leaves.map((el) => { const r = document.createRange(); r.selectNodeContents(el);
    return {el, rects: [...r.getClientRects()].filter((q) => q.width > 1 && q.height > 1)}; });
  const name = (el) => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} "${el.textContent.trim().slice(0, 30)}"`;
  // 1. silk box vs text
  const box = document.querySelector('.silk-box').getBoundingClientRect();
  for (const t of text) for (const q of t.rects) {
    const x = Math.min(q.right, box.right) - Math.max(q.left, box.left), y = Math.min(q.bottom, box.bottom) - Math.max(q.top, box.top);
    if (x > 1 && y > 1) { out.push(`text over the silk: ${name(t.el)}`); break; }
  }
  // 2. targets
  const targets = [...document.querySelectorAll('a[href], button, [tabindex="0"]')].filter((el) => shown(el) && !el.classList.contains('skip'))
    .map((el) => ({el, r: el.getBoundingClientRect()})).filter((t) => t.r.width > 0);
  for (const t of targets) if (t.r.width < 43.5 || t.r.height < 43.5) out.push(`target under 44px: ${name(t.el)} ${Math.round(t.r.width)}x${Math.round(t.r.height)}`);
  for (let i = 0; i < targets.length; i++) for (let j = i + 1; j < targets.length; j++) {
    const a = targets[i], b = targets[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const dx = Math.max(b.r.left - a.r.right, a.r.left - b.r.right), dy = Math.max(b.r.top - a.r.bottom, a.r.top - b.r.bottom);
    if (Math.max(dx, dy) < 7.5) out.push(`targets closer than 8px: ${name(a.el)} / ${name(b.el)} (${Math.round(Math.max(dx, dy))}px)`);
  }
  // 3. contrast on every tint
  const rgb = (s) => s.match(/[\d.]+/g).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (const t of text) {
    const s = getComputedStyle(t.el), c = rgb(s.color), size = parseFloat(s.fontSize), need = size >= 24 ? 3 : 4.5;
    for (const tint of tints) {
      const bg = hex(tint), a = c[3] ?? 1, fg = c.slice(0, 3).map((v, k) => v * a + bg[k] * (1 - a));
      const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      if (ratio < need) { out.push(`contrast ${ratio.toFixed(2)} < ${need} on ${tint}: ${name(t.el)}`); break; }
    }
  }
  return out;
}"""

FIRST = r"""() => {
  const out = [], vh = innerHeight, vw = document.documentElement.clientWidth;
  for (const el of document.querySelectorAll('.hero h1, .store-name, .store-line, .store-more, .silk-box, .silk-note, .silk-tiles, .top')) {
    const r = el.getBoundingClientRect();
    if (r.bottom > vh + .5 || r.top < -.5 || r.right > vw + .5) out.push(`not in the first view: ${el.className || el.tagName} (bottom ${Math.round(r.bottom)} of ${vh})`);
  }
  return out;
}"""

HREFS = "() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))"

# 10. what to measure: [label, clip rect, kind]; kind 'ink' = first column that differs from the room, 'line' = the
# first pink column in the strip under the active name's baseline
EDGES = r"""() => {
  const out = [], pad = 24;
  const add = (label, el, kind) => { const r = el.getBoundingClientRect(); if (!r.width) return;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const y0 = kind === 'line' ? r.bottom - fs * .2 : r.top, y1 = kind === 'line' ? r.bottom : r.bottom;
    out.push({label, kind, x: Math.max(0, r.left - pad), y: y0 + scrollY, w: 80 + pad, h: y1 - y0}); };
  add('logo', document.querySelector('.brand img'), 'ink');
  add('sentence', document.querySelector('.hero h1'), 'ink');
  document.querySelectorAll('.store').forEach((li, i) => {
    const n = li.querySelector('.store-name > *');
    add(`name ${i + 1} "${n.textContent}"`, n, 'ink');
    if (li.classList.contains('is-on')) add(`line under name ${i + 1}`, n, 'line');
    li.querySelectorAll('.store-line, .store-more a').forEach((d) => add(`"${d.textContent.trim().slice(0, 24)}"`, d, 'ink'));
  });
  return out;
}"""


def edges(page, tag):
    """The pixel column each thing's ink starts at, from a screenshot of the page."""
    page.mouse.move(5, page.viewport_size["height"] - 5)
    page.evaluate("document.activeElement && document.activeElement.blur()")
    page.wait_for_timeout(500)
    boxes = page.evaluate(EDGES)
    bg = page.evaluate("getComputedStyle(document.body).backgroundColor")
    bg = np.array([float(v) for v in bg[bg.index("(") + 1:bg.index(")")].split(",")[:3]])
    out = []
    for b in boxes:
        clip = {"x": b["x"], "y": b["y"], "width": b["w"], "height": max(1, b["h"])}
        a = np.asarray(Image.open(io.BytesIO(page.screenshot(clip=clip, full_page=True))).convert("RGB")).astype(float)
        if b["kind"] == "line":
            hit = (a[..., 0] > 160) & (a[..., 1] < 130) & (a[..., 0] - a[..., 1] > 70)
        else:
            hit = np.abs(a - bg).max(-1) > 60
        cols = np.nonzero(hit.any(0))[0]
        if len(cols): out.append((b["label"], b["x"] + cols[0]))
        else: out.append((b["label"], None))
    ref = out[0][1]
    fails = []
    for label, x in out:
        if x is None: fails.append(f"{tag} left edge: no ink found for {label}")
        elif abs(x - ref) > 1: fails.append(f"{tag} left edge: {label} starts at x={x:.0f}, the logo at x={ref:.0f} ({x - ref:+.0f} px)")
    return fails, out


def fringe(seed=False):
    """11. composite every cutout on each tint; an edge pixel lighter than both the tint and the object next to it
    by more than 3 levels is a halo (the tints are near white, so a white halo can only be a few levels lighter)."""
    from scipy import ndimage as ndi
    fails, n = [], 0
    for path in sorted((ROOT / "studio" / "shelf").glob("*.webp")):
        im = np.asarray(Image.open(path).convert("RGBA")).astype(float)
        if im[..., 3].min() > 250: continue                    # a full picture (the Boutique), not a cutout
        n += 1
        rim = np.concatenate([im[0, :, 3], im[-1, :, 3], im[:, 0, 3], im[:, -1, 3]])
        if rim.max() > 0:   # a shadow or object cut by the picture's edge shows as a hard line on the page
            fails.append(f"[edge] {path.name}: alpha reaches {int(rim.max())} on the outermost row or column (must be 0)")
        rgb, al = im[..., :3], im[..., 3] / 255
        if seed:   # a 2 px white ring, as a cut-out from a white backdrop without un-mixing would leave
            ring = ndi.binary_dilation(al > .5, iterations=2) & (al < .5)
            rgb = np.where(ring[..., None], 255, rgb); al = np.where(ring, .7, al)
        solid = al > .96
        edge = (al > .04) & ~solid & ndi.binary_dilation(solid, iterations=3)
        Y = lambda c: c @ np.array([.299, .587, .114])
        # the object beside an edge pixel: its lightest solid pixel within 4 px (a white flower or a stone that
        # reaches the edge is the object's own colour, not a halo)
        w = ndi.maximum_filter(solid.astype(float), 9)
        objY = ndi.maximum_filter(np.where(al > .8, Y(rgb), 0), 9)
        for tint in TINTS:
            t = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)], float)
            c = rgb * al[..., None] + t * (1 - al[..., None])
            bad = edge & (w > 0) & (Y(c) > np.maximum(Y(t), objY) + 3)       # the tints are near white: 3 levels shows
            if bad.sum() > 0:
                ys, xs = np.nonzero(bad)
                fails.append(f"[fringe] {path.name} on {tint}: {bad.sum()} edge pixels lighter than the tint and the object (e.g. at {xs[0]},{ys[0]})")
    return fails, n


def json_hrefs():
    out = []
    for s in DATA["stores"]:
        if s.get("url"): out.append(s["url"])
        for lang in LANGS:
            if s[lang].get("more"): out.append(s[lang]["more"]["url"])
    out += [p["url"] for k in ("floor", "goods") for p in DATA["shelf"][k]] + [DATA["shelf"]["wide"]["url"], DATA["shelf"]["side"]["url"]] + [f["url"] for f in DATA["free"]] + [w["url"] for w in DATA["work"]] + [f["url"] for f in DATA["footer"]]
    return sorted(set(out))


def cloth(page):
    """The silk box as an image, and the mean colour of its cloth (pixels clearly not the room)."""
    box = page.locator(".silk-box")
    if not page.evaluate("() => { const r = document.querySelector('.silk-box').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"):
        box.scroll_into_view_if_needed(); page.wait_for_timeout(300)   # off screen the cloth rests; look at it first
    png = box.screenshot(animations="allow")
    im = Image.open(io.BytesIO(png)).convert("RGB")
    bg = page.evaluate("getComputedStyle(document.body).backgroundColor")
    bgc = [int(v) for v in bg[bg.index("(") + 1:bg.index(")")].split(",")[:3]]
    a = np.asarray(im.resize((96, 96)), dtype=np.float32).reshape(-1, 3)
    px = a[np.abs(a - np.array(bgc, np.float32)).sum(1) > 24]
    mean = px.mean(0).tolist() if len(px) else [0, 0, 0]
    return im, mean


def far(a, b): return max(abs(x - y) for x, y in zip(a, b))


def diff(a, b):
    """Mean absolute difference of two same-size pictures, in 0-255 levels."""
    return float(np.abs(np.asarray(a, dtype=np.int16) - np.asarray(b, dtype=np.int16)).mean())


def stills():
    """Capture each store's still: the live canvas at pose 0, settled, on true transparency, 1100 px square."""
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1600, "height": 1400}, reduced_motion="reduce")
        page.goto(URL["en"], wait_until="networkidle")
        page.add_style_tag(content="html,body{background:transparent!important;transition:none!important}"
                                   ".top,.hero h1,.silk-note,.silk-tiles{display:none!important}.stores{position:absolute!important;left:-9999px}"
                                   ".hero{display:block!important;padding:0!important;min-height:0!important}"
                                   ".silk{width:1100px!important;margin:0!important}")
        page.wait_for_function(LIVE, timeout=15000)
        for i, s in enumerate(DATA["stores"]):
            page.locator(".store").nth(i).dispatch_event("focusin")
            page.wait_for_timeout(700)
            page.evaluate("() => window.dispatchEvent(new Event('resize'))")
            png = page.locator(".silk-box").screenshot(omit_background=True)
            im = Image.open(io.BytesIO(png)).convert("RGBA")
            assert im.size == (1100, 1100), im.size
            out = ROOT / "studio" / "prints" / f"{s['id']}-still.webp"
            im.save(out, "WEBP", quality=84, method=6, alpha_quality=90)
            print(f"wrote {out.relative_to(ROOT)} {out.stat().st_size // 1024} KB")
        browser.close()


# 11. the scarf tiles: where they sit and how big; [problems]
TILE_GEOM = r"""([w, h]) => {
  const out = [], t = [...document.querySelectorAll('.silk-tile')].map((b) => b.getBoundingClientRect());
  if (t.length !== 10) return [`${t.length} scarf tiles, want 10`];
  const rows = [...new Set(t.map((r) => Math.round(r.top)))], size = Math.min(...t.map((r) => Math.min(r.width, r.height)));
  const gaps = t.slice(1).map((r, i) => [t[i], r]).filter(([a, b]) => Math.round(a.top) === Math.round(b.top)).map(([a, b]) => b.left - a.right);
  const gap = Math.min(...gaps);
  // stacked layout (phones, portrait tablets): the silk sits under the sentence, the tiles in 5 x 2 under the caption
  const phone = document.querySelector('.silk-box').getBoundingClientRect().top > document.querySelector('.hero h1').getBoundingClientRect().bottom;
  if (size < 43.5) out.push(`scarf tiles ${size.toFixed(1)}px, under 44`);
  if (gap < 7.5) out.push(`scarf tiles ${gap.toFixed(1)}px apart, under 8`);
  if (phone && rows.length !== 2) out.push(`scarf tiles in ${rows.length} rows on a phone, want 5 x 2`);
  if (!phone && rows.length !== 1) out.push(`scarf tiles in ${rows.length} rows, want one`);
  if (w === 1440 && (size < 47.5 || size > 52.5 || gap < 9.5 || gap > 12.5)) out.push(`scarf tiles ${size.toFixed(1)}px with ${gap.toFixed(1)}px gaps at 1440, want 48-52 and 10-12`);
  const L = Math.min(...t.map((r) => r.left)), R = Math.max(...t.map((r) => r.right));
  if (phone) {   // aligned to the caption's edges, which on a phone are the page edges (the sentence's left)
    const page = document.querySelector('.hero h1').getBoundingClientRect(), cap = document.querySelector('.silk-note').getBoundingClientRect();
    if (Math.abs(L - cap.left) > 1.5 || Math.abs(R - cap.right) > 1.5) out.push(`scarf tiles ${L.toFixed(1)}-${R.toFixed(1)}, caption ${cap.left.toFixed(1)}-${cap.right.toFixed(1)}`);
    if (w < 600 && Math.abs(L - page.left) > 1.5) out.push(`scarf tiles start at ${L.toFixed(1)}, the page edge is ${page.left.toFixed(1)}`);
  } else {       // centred under the silk, as the caption is
    const box = document.querySelector('.silk-box').getBoundingClientRect();
    if (Math.abs((L + R) / 2 - (box.left + box.right) / 2) > 1.5) out.push(`scarf tiles not centred under the silk (${((L + R) / 2).toFixed(1)} vs ${((box.left + box.right) / 2).toFixed(1)})`);
  }
  // never over the cloth (the canvas holds every pose, pulled or in the wind) nor over text
  const keep = [document.querySelector('.silk-box'), ...document.querySelectorAll('.silk-note, .silk-play, .hero h1, .store')];
  for (const r of t) for (const el of keep) { const q = el.getBoundingClientRect();
    if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > .5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > .5) { out.push(`a scarf tile overlaps ${el.className || el.tagName}`); return out; } }
  return out;
}"""
STATE = """() => ({caption: document.querySelector('.silk-caption').textContent, say: document.querySelector('.silk-say').textContent,
  pressed: [...document.querySelectorAll('.silk-tile')].map((b, i) => b.getAttribute('aria-pressed') === 'true' ? i : -1).filter((i) => i >= 0),
  tabbable: [...document.querySelectorAll('.silk-tile')].map((b, i) => b.tabIndex === 0 ? i : -1).filter((i) => i >= 0),
  on: [...document.querySelectorAll('.store')].findIndex((li) => li.classList.contains('is-on')),
  tint: document.body.style.getPropertyValue('--tint').trim().toUpperCase(), focus: document.activeElement.className,
  label: document.querySelector('.silk-view').getAttribute('aria-label')})"""
FULL = re.compile(r"/assets/silk/(\d\d)\.webp")


def scarves(page, tag, phone, w, h, got):
    """Each tile dyes the silk and names it (click or tap at every size, arrow keys at 1440 and 390); pressed state;
    full prints fetched only when chosen; stores win afterwards; a touch pick survives scrolling."""
    fails = [f"{tag} {m}" for m in page.evaluate(TILE_GEOM, [w, h])]
    page.wait_for_function("[...document.querySelectorAll('.silk-tile img')].every((i) => i.complete && i.naturalWidth)", timeout=8000)
    store03 = {c["id"] for c in SCARVES if any(s["print"].endswith(f"/{c['id']}.webp") for s in DATA["stores"])}
    early = {n for n in got if n not in store03}
    if early: fails.append(f"{tag} full scarf prints fetched before any was chosen: {sorted(early)}")
    page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
    page.locator(".silk-play").click()           # hold the cloth: a change of picture is then the print alone
    page.wait_for_timeout(300)
    chosen = set(store03)
    def pick_ok(i, how, before):
        page.wait_for_timeout(450)
        st, (a, _) = page.evaluate(STATE), cloth(page)
        name = SCARVES[i]["ja" if tag.startswith("[ja") else "en"]
        out = []
        if st["caption"] != name or st["say"] != name: out.append(f"{how} scarf {i + 1}: caption {st['caption']!r}, spoken {st['say']!r}, want {name!r}")
        if name not in st["label"]: out.append(f"{how} scarf {i + 1}: the canvas label stayed {st['label']!r}")
        if st["pressed"] != [i] or st["tabbable"] != [i]: out.append(f"{how} scarf {i + 1}: pressed {st['pressed']}, tabbable {st['tabbable']}")
        if st["on"] != -1: out.append(f"{how} scarf {i + 1}: store {st['on'] + 1} keeps its underline")
        if st["tint"] != ROOM: out.append(f"{how} scarf {i + 1}: room tint {st['tint']}, want {ROOM}")
        if before is not None and diff(before, a) < 2: out.append(f"{how} scarf {i + 1}: the silk did not change (diff {diff(before, a):.2f})")
        chosen.add(SCARVES[i]["id"])
        extra = {n for n in got if n not in chosen}
        if extra: out.append(f"{how} scarf {i + 1}: full prints fetched without being chosen: {sorted(extra)}")
        return [f"{tag} {m}" for m in out], a
    before, _ = cloth(page)
    for i in list(range(1, 10)) + [0]:        # start away from Selvedge's neighbour order, end on 01
        tile = page.locator(".silk-tile").nth(i)
        if phone: tile.tap()
        else: tile.click()
        f, before = pick_ok(i, "tap" if phone else "click", before)
        fails += f
    if w in (1440, 390):                      # keyboard: arrows walk the row (down jumps a row of five on phones), Home and End
        page.locator(".silk-tile").nth(0).focus()
        for i in range(1, 10):
            page.keyboard.press("ArrowRight")
            f, before = pick_ok(i, "ArrowRight to", before); fails += f
        page.keyboard.press("Home"); f, before = pick_ok(0, "Home to", before); fails += f
        page.keyboard.press("ArrowDown"); f, before = pick_ok(5 if phone else 1, "ArrowDown to", before); fails += f
        page.keyboard.press("End"); f, before = pick_ok(9, "End to", before); fails += f
        if "silk-tile" not in page.evaluate(STATE)["focus"]: fails.append(f"{tag} focus left the tiles while arrowing")
    said = page.evaluate(STATE)["say"]
    # stores win afterwards; the spoken line stays quiet while stores are merely pointed at
    for k, s in enumerate(DATA["stores"]):
        if phone: break
        page.locator(".store").nth(k).locator(".store-name > *").hover()
        page.wait_for_timeout(450)
        st, (a, _) = page.evaluate(STATE), cloth(page)
        want = [int(c["id"]) - 1 for c in SCARVES if s["print"].endswith(f"/{c['id']}.webp")]
        if st["on"] != k: fails.append(f"{tag} after a scarf, pointing at {s['name']} does not choose it")
        if st["pressed"] != want: fails.append(f"{tag} {s['name']} on show, but tiles {st['pressed']} are pressed (want {want})")
        if st["tint"] != s["tint"].upper(): fails.append(f"{tag} {s['name']} on show, room tint {st['tint']}")
        if k == 0 and diff(before, a) < 2: fails.append(f"{tag} after a scarf, {s['name']} does not dye the silk")
        if st["say"] != said: fails.append(f"{tag} pointing at {s['name']} changed the spoken line to {st['say']!r}")
        before = a
    if phone:                                  # a tapped scarf survives scrolling the stores past the middle
        page.locator(".silk-tile").nth(1).tap(); page.wait_for_timeout(450)
        for k in range(len(DATA["stores"])):
            page.evaluate("(i) => { const r = document.querySelectorAll('.store')[i].getBoundingClientRect();"
                          " scrollTo({top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant'}); }", k)
            page.wait_for_timeout(350)
        st = page.evaluate(STATE)
        if st["on"] != -1 or st["pressed"] != [1]: fails.append(f"{tag} scrolling past the stores undid the tapped scarf (store {st['on'] + 1} on, pressed {st['pressed']})")
        page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
    page.locator(".silk-play").click()
    return fails


def no_webgl(browser_type):
    """With JS but no WebGL the tiles can do nothing, so they are hidden."""
    b = browser_type.launch(channel="chrome", headless=True, args=["--disable-webgl", "--disable-3d-apis"])
    out = []
    for lang in LANGS:
        page = b.new_page(viewport={"width": 1440, "height": 900})
        page.goto(URL[lang], wait_until="networkidle"); page.wait_for_timeout(1200)
        if page.evaluate("getComputedStyle(document.querySelector('.silk-tiles')).display !== 'none'"):
            out.append(f"[{lang} no WebGL] the scarf tiles show but can do nothing")
        page.close()
    b.close()
    return out


def run():
    fails, combos, budget, fontnodes, edge_counts, lazies = [], 0, [], [], [], []
    f11, cutouts = fringe(SEED == "fringe")
    fails += f11
    want = json_hrefs()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for lang in LANGS:
            for w, h in SIZES:
                phone = w < 600
                tag = f"[{lang} {w}x{h}]"
                ctx = browser.new_context(viewport={"width": w, "height": h}, has_touch=phone, is_mobile=phone,
                                          device_scale_factor=1, reduced_motion="no-preference")
                page = ctx.new_page()
                errors, failed, external, sizes, fetched = [], [], [], {}, set()
                page.on("console", lambda m: m.type == "error" and errors.append(m.text))
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("requestfailed", lambda r: failed.append(f"{r.url} {r.failure}"))
                def resp(r):
                    if r.status >= 400: failed.append(f"{r.status} {r.url}")
                    if (m := FULL.search(r.url)): fetched.add(m.group(1))
                page.on("response", resp)
                page.on("request", lambda r: (not r.url.startswith(HOST) and not r.url.startswith("data:")) and external.append(r.url))
                if SEEDS.get(SEED): page.add_init_script(f"addEventListener('DOMContentLoaded',()=>{{const s=document.createElement('style');s.textContent={json.dumps(SEEDS[SEED])};document.head.append(s)}})")
                if SEED in SEED_JS: page.add_init_script(SEED_JS[SEED])
                page.goto(URL[lang], wait_until="load")
                # 9. budget: everything fetched by the load event, before the folds and full prints are asked for
                # lazy pictures below the fold are fetched by Chrome's look-ahead at low priority; they are not the
                # first view, so they are counted apart (and reported) rather than in the budget
                kb, lazy = page.evaluate("""() => { const all = [...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')];
                  const below = new Set([...document.querySelectorAll('img[loading=lazy]')].filter(i => i.getBoundingClientRect().top > innerHeight).map(i => i.src));
                  const first = all.filter(e => !/folds\\.bin|prints\\/(?!.*-still)/.test(e.name));
                  const sum = (l) => l.reduce((s, e) => s + (e.encodedBodySize || 0), 0) / 1024;
                  return [sum(first.filter(e => !below.has(e.name))), sum(first.filter(e => below.has(e.name)))]; }""")

                budget.append(kb)
                if kb > 400: fails.append(f"{tag} first view is {kb:.0f} KB before the folds and prints (budget 400)")
                try: page.wait_for_function(LIVE, timeout=15000)
                except Exception: fails.append(f"{tag} the silk never went live")
                page.wait_for_load_state("networkidle")
                lazies.append(page.evaluate("""() => { const below = new Set([...document.querySelectorAll('img[loading=lazy]')]
                  .filter(i => i.getBoundingClientRect().top > innerHeight).map(i => i.src));
                  return performance.getEntriesByType('resource').filter(e => below.has(e.name)).reduce((s, e) => s + (e.encodedBodySize || 0), 0) / 1024; }"""))
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(400)
                combos += 1
                fails += [f"{tag} {m}" for m in page.evaluate(GEOMETRY, TINTS)]
                if (w, h) in FIRST_VIEW: fails += [f"{tag} {m}" for m in page.evaluate(FIRST)]
                have = set(page.evaluate(HREFS))
                fails += [f"{tag} href from the JSON missing in the page: {u}" for u in want if u not in have]
                if w in (1440, 390):
                    f10, got = edges(page, tag)
                    fails += f10; edge_counts.append(len(got))
                if SHOTS and w in (1440, 390):
                    page.screenshot(path=str(SHOTS / f"{lang}-{w}-full.png"), full_page=True)
                # 5. each store dyes the silk
                n = len(DATA["stores"])
                _, before = cloth(page)
                for i in list(range(1, n)) + [0]:
                    row = page.locator(".store").nth(i)
                    if phone:   # touch: the store crossing the middle of the screen picks the silk
                        page.evaluate("(i) => { const r = document.querySelectorAll('.store')[i].getBoundingClientRect();"
                                      " scrollTo({top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant'}); }", i)
                        page.wait_for_timeout(400)
                        on = page.evaluate("[...document.querySelectorAll('.store')].findIndex(li => li.classList.contains('is-on'))")
                        if on != i: fails.append(f"{tag} scrolling store {i + 1} to the middle chose store {on + 1}")
                        page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
                    elif i == 0:  # the keyboard: focus, not hover
                        page.mouse.move(w - 2, h - 2)
                        (row.locator("a, [tabindex='0']").first).focus()
                    else:
                        try: row.locator(".store-name > *").hover(timeout=3000)
                        except Exception: fails.append(f"{tag} store {i + 1}'s name cannot be pointed at: something covers it")
                    page.wait_for_timeout(1600)
                    im, after = cloth(page)
                    how = "scroll" if phone else ("focus" if i == 0 else "hover")
                    if far(before, after) < 10:
                        fails.append(f"{tag} the silk did not change on {how} of {DATA['stores'][i]['name']} (mean colour {[round(v) for v in before]} -> {[round(v) for v in after]})")
                    if SHOTS and w in (1440, 390): im.save(SHOTS / f"{lang}-{w}-silk-{DATA['stores'][i]['id']}.png")
                    before = after
                # 6b. pause stops the cloth
                page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
                page.locator(".silk-play").click()
                page.wait_for_timeout(300)
                a, _ = cloth(page); page.wait_for_timeout(700); b, _ = cloth(page)
                if diff(a, b) > .05: fails.append(f"{tag} paused, but the cloth still moves (mean diff {diff(a, b):.2f})")
                page.locator(".silk-play").click()
                page.wait_for_timeout(300)
                a, _ = cloth(page); page.wait_for_timeout(500); b, _ = cloth(page)
                if diff(a, b) < .05: fails.append(f"{tag} played again, but the cloth does not move")
                # 11. the scarves (after the stores, so the store prints are already resident, as on a real visit)
                fails += scarves(page, tag, phone, w, h, fetched)
                fails += [f"{tag} console: {m}" for m in errors] + [f"{tag} request failed: {m}" for m in failed]
                fails += [f"{tag} external request: {m}" for m in sorted(set(external))]
                ctx.close()
            # 6a. reduced motion: still cloth, instant prints (desktop, once per language)
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            page = ctx.new_page()
            if SEEDS.get(SEED): page.add_init_script(f"addEventListener('DOMContentLoaded',()=>{{const s=document.createElement('style');s.textContent={json.dumps(SEEDS[SEED])};document.head.append(s)}})")
            if SEED in SEED_JS: page.add_init_script(SEED_JS[SEED])
            page.goto(URL[lang], wait_until="networkidle")
            page.wait_for_function(LIVE, timeout=15000); page.wait_for_timeout(400)
            a, _ = cloth(page); page.wait_for_timeout(900); b, _ = cloth(page)
            if diff(a, b) > .05: fails.append(f"[{lang} reduced motion] the cloth moves (mean diff {diff(a, b):.2f})")
            if page.evaluate("getComputedStyle(document.body).transitionDuration") not in ("0s",):
                fails.append(f"[{lang} reduced motion] the room's tint still fades")
            try: page.locator(".store").nth(1).locator(".store-name > *").hover(timeout=3000)
            except Exception: fails.append(f"[{lang} reduced motion] store 2's name cannot be pointed at: something covers it")
            page.wait_for_timeout(120); c, m1 = cloth(page); page.wait_for_timeout(1200); d, m2 = cloth(page)
            if diff(c, d) > .05: fails.append(f"[{lang} reduced motion] the print did not switch at once (diff {diff(c, d):.2f} between 0.1 s and 1.3 s)")
            ctx.close()
        # 8b. every Latin letter in Gowun Dodum (Chrome's own record of the fonts it drew each node with)
        for lang in LANGS:
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.goto(URL[lang], wait_until="networkidle"); page.evaluate("document.fonts.ready")
            cdp = page.context.new_cdp_session(page)
            cdp.send("DOM.enable"); cdp.send("CSS.enable")
            root = cdp.send("DOM.getDocument", {"depth": -1, "pierce": False})["root"]
            seen = 0
            def walk(n):
                nonlocal seen
                for c in n.get("children", []):
                    if c["nodeType"] == 3 and c["nodeValue"].strip() and n.get("localName") not in ("script", "style", "title"):
                        latin = sum(1 for ch in c["nodeValue"] if ch.isascii() and not ch.isspace() or "À" <= ch <= "ɏ" or ch in "’‘“”–—…")
                        if not latin: continue
                        fonts = cdp.send("CSS.getPlatformFontsForNode", {"nodeId": n["nodeId"]})["fonts"]
                        seen += 1
                        other = [f for f in fonts if f["familyName"] != "Gowun Dodum" and not f.get("isCustomFont")]
                        if not any(f["familyName"] == "Gowun Dodum" for f in fonts):
                            fails.append(f"[{lang} font] {c['nodeValue'].strip()[:30]!r} not drawn in Gowun Dodum: {fonts}")
                        elif other and lang == "en":
                            fails.append(f"[{lang} font] {c['nodeValue'].strip()[:30]!r} falls back to {[f['familyName'] for f in other]}")
                    walk(c)
            walk(root)
            fontnodes.append(seen)
            if not seen: fails.append(f"[{lang} font] no text checked")
            page.close()
        browser.close()
        fails += no_webgl(p.chromium)
    for m in fails: print("FAIL", m)
    print(f"first view before folds and prints: {min(budget):.0f}-{max(budget):.0f} KB (lazy pictures below the fold fetched early: {min(lazies):.0f}-{max(lazies):.0f} KB); text nodes font-checked: {fontnodes}")
    print(f"left edges measured: {sum(edge_counts)} in {len(edge_counts)} loads; cutouts fringe-checked: {cutouts} x {len(TINTS)} tints")
    print(f"{combos} page loads checked ({len(LANGS)} languages x {len(SIZES)} sizes, {len(TINTS)} tints each): {len(fails)} problems"
          + (f" [defect seeded: {SEED}]" if SEED else ""))
    return 1 if fails else 0


if __name__ == "__main__":
    if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
    if "--stills" in argv: stills(); sys.exit(0)
    sys.exit(run())
