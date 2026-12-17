#!/usr/bin/env python3
"""Write lovespark.love/studio/ (studio/index.html, English) and /studio/ja/ (studio/ja/index.html, Japanese) from
data/studio.json. The two pages are GENERATED: edit the JSON (or this file's template) and run

    python3 scripts/build_studio.py            # write both pages
    python3 scripts/build_studio.py --check    # exit 1 if a page is out of date (for a pre-commit hook or CI)

Opening a new store is one entry in "stores": id, name, url (or "soon": true), print (a 1024 px square under studio/,
or an existing one under assets/), tint, and en/ja text (line, caption, alt). Its still (studio/prints/<id>-still.webp)
is captured from the live silk by: python3 scripts/check_studio.py --stills

Every CSS, JS and picture URL carries ?v=<hash of the file>, because the site's service worker caches pictures and
versioned files for good (sw.js): a changed file gets a new URL.
"""
import hashlib, html, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STUDIO = ROOT / "studio"
DATA = ROOT / "data" / "studio.json"
FOLDS = "../assets/silk/folds.bin?v=2"         # the Fabric Lab's own folds file and version
STILL = 1100                                   # px, the square the stills are captured at
e = lambda s: html.escape(str(s), quote=True)


def ver(rel):
    """?v= from the file's content; a file not made yet gets v=0 (the stills, before the first capture)."""
    f = (STUDIO / rel).resolve()
    return hashlib.sha1(f.read_bytes()).hexdigest()[:10] if f.exists() else "0"


def page(d, lang):
    t = d["page"][lang]
    up = "" if lang == "en" else "../"            # the ja page lives one folder down
    src = lambda rel: f"{up}{rel}?v={ver(rel)}"
    url = d["site"] + ("" if lang == "en" else "ja/")
    first = d["stores"][0]
    still = lambda s: f"prints/{s['id']}-still.webp"
    root_rel = lambda u: u if not u.startswith("/") or u.startswith("//") else u   # same-origin paths stay as they are
    from PIL import Image
    LW, LH = Image.open(STUDIO / "logo.webp").size
    out = []
    w = out.append
    w(f"""<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(t['title'])}</title>
<meta name="description" content="{e(t['description'])}">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#FFFDFE">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="en" href="{d['site']}">
<link rel="alternate" hreflang="ja" href="{d['site']}ja/">
<link rel="alternate" hreflang="x-default" href="{d['site']}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="LoveSpark">
<meta property="og:title" content="{e(t['title'])}">
<meta property="og:description" content="{e(t['description'])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{d['site']}og.jpg?v={ver('og.jpg')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(first[lang]['alt'])}">
<meta property="og:locale" content="{'en_GB' if lang == 'en' else 'ja_JP'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@LoveSpark_JP">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="{up}fonts/GowunDodum-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{src(still(first))}" as="image" fetchpriority="high">
<link rel="stylesheet" href="{src('studio.css')}">
<script defer src="{src('silk.js')}"></script>
<script defer src="{src('studio.js')}"></script>
</head>
<body style="--tint:{first['tint']}" data-folds="{up}{FOLDS}">
<a class="skip" href="#stores">{e(t['skip'])}</a>
<header class="top">
  <a class="brand" href="./"><img src="{src('logo.webp')}" width="{LW}" height="{LH}" alt="LoveSpark Studio"></a>
  <nav class="nav" aria-label="{e(t['title'])}">
    <a class="nav-section" href="#pieces">{e(t['nav']['pieces'])}</a>
    <a class="nav-section" href="#work">{e(t['nav']['work'])}</a>
    <a href="{t['lang']['href']}" lang="{t['lang']['hreflang']}" hreflang="{t['lang']['hreflang']}">{e(t['lang']['label'])}</a>
  </nav>
</header>
<main id="main">
<section class="hero" aria-labelledby="intro" style="--n:{len(d['stores'])}">
  <h1 id="intro">{e(t['h1'])}</h1>
  <figure class="silk">
    <div class="silk-box">
      <img class="silk-still" src="{src(still(first))}" width="{STILL}" height="{STILL}" alt="{e(first[lang]['alt'])}" fetchpriority="high">
      <canvas class="silk-view" hidden role="img" aria-label="{e(first[lang]['alt'])}"></canvas>
    </div>
    <figcaption class="silk-cap"><div class="silk-note"><span class="silk-caption">{e(first[lang]['caption'])}</span><button class="silk-play" type="button" hidden aria-label="{e(t['pause'])}" data-pause="{e(t['pause'])}" data-play="{e(t['play'])}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="i-pause" d="M9 6.5v11M15 6.5v11"/><path class="i-play" d="M9 6.2v11.6L18 12z"/></svg></button></div>
    <div class="silk-tiles" role="group" aria-label="{e(t['scarves_label'])}" data-off>"""
    + "".join(f"""<button class="silk-tile" type="button" aria-pressed="false" tabindex="-1" aria-label="{e(c[lang])}" data-name="{e(c[lang])}" data-alt="{e(t['scarf_alt'].format(name=c[lang]))}" data-print="{e(src('../assets/silk/' + c['id'] + '.webp'))}"><img data-src="{src('../assets/silk/' + c['id'] + '-tile.webp')}" width="144" height="144" alt=""></button>""" for c in d["scarves"])
    + f"""</div>
    <p class="silk-say" aria-live="polite" aria-atomic="true"></p></figcaption>
  </figure>
  <ul class="stores" id="stores" aria-label="{e(t['stores_label'])}">""")
    for i, s in enumerate(d["stores"]):
        x = s[lang]
        cls = "store is-on" if i == 0 else "store"
        attrs = (f'data-store="{e(s["id"])}" data-tint="{e(s["tint"])}" data-print="{e(src(s["print"]))}" '
                 f'data-still="{e(src(still(s)))}" data-caption="{e(x["caption"])}" data-alt="{e(x["alt"])}"')
        w(f'    <li class="{cls}" {attrs}>')
        if s.get("soon"):
            w(f'      <h2 class="store-name"><span class="store-soon" tabindex="0" aria-describedby="line-{e(s["id"])}">{e(s["name"])}</span></h2>')
        else:
            w(f'      <h2 class="store-name"><a href="{e(s["url"])}">{e(s["name"])}</a></h2>')
        w(f'      <p class="store-line" id="line-{e(s["id"])}">{e(x["line"])}</p>')
        if x.get("more"):
            m = x["more"]
            w(f'      <p class="store-more"><a href="{e(m["url"])}">{e(m["label"])}</a> <span class="quiet">{e(m["note"])}</span></p>')
        w("    </li>")
    w("""  </ul>
</section>""")
    sh = d["shelf"]
    size = lambda it: Image.open(STUDIO / it["img"]).size

    def item(it, cls, style="", second=None):
        x = it[lang]
        W, H = size(it)
        sub = second if second is not None else it["store"]
        return (f'    <li class="{cls}"><a href="{e(it["url"])}"><span class="item-pic"{style}><img src="{src(it["img"])}" width="{W}" height="{H}" '
                f'loading="lazy" decoding="async" alt="{e(x["alt"])}"></span><span class="item-text"><span class="item-name">{e(x["name"])}</span>'
                f'<span class="item-sub">{e(sub)}</span></span></a></li>')
    w(f"""<section class="shelf" id="pieces" aria-labelledby="pieces-title">
  <h2 class="section-title" id="pieces-title">{e(t['pieces_title'])}</h2>""")
    # row 1: furniture at true relative size; every picture's floor is the same height above its bottom, so the
    # objects stand on one line. Each is sized against the widest (the byobu) and the tallest sets the box.
    fl = sh["floor"]
    RW = max(size(i)[0] for i in fl); RH = max(size(i)[1] for i in fl)
    w(f'  <ul class="row row-floor" style="--box:{RW}/{RH}">')
    for it in fl:
        w(item(it, "item", f' style="--w:{size(it)[0] / RW * 100:.2f}%"'))
    w("  </ul>")
    w('  <ul class="row row-goods">')
    for it in sh["goods"]:
        w(item(it, "item"))
    w("  </ul>")
    w('  <ul class="row row-wide">')
    wd = sh["wide"]
    w(item(wd, "item item-wide", second=wd[lang]["line"]))
    w(item(sh["side"], "item item-side"))
    w("  </ul>")
    links = [f'<li><a href="{e(f["url"])}">{e(f[lang])}</a></li>' for f in d["free"]]
    w(f"""  <p class="free" id="free-lead">{e(t['free_lead'])}</p>
  <ul class="free-list" aria-labelledby="free-lead">{''.join(links)}</ul>
</section>
<section class="shelf" id="work" aria-labelledby="work-title">
  <h2 class="section-title" id="work-title">{e(t['work_title'])}</h2>
  <ul class="work">""")
    for k in d["work"]:
        x = k[lang]
        w(f"""    <li><a href="{e(root_rel(k['url']))}"><img src="{src(k['img'])}" width="144" height="144" loading="lazy" decoding="async" alt=""><span class="work-name">{e(x['name'])}</span><span class="work-line">{e(x['line'])}</span></a></li>""")
    w(f"""  </ul>
</section>
</main>
<footer class="foot">
  <a class="sparky" href="/"><img src="{up}../images/sparky-avatar.webp" width="128" height="128" loading="lazy" decoding="async" alt="{e(t['sparky_alt'])}"></a>
  <ul class="foot-links" aria-label="{e(t['footer_label'])}">""")
    for f in d["footer"]:
        short = ' class="short"' if len(f["label"]) <= 2 else ""      # its 44 px target reaches past the ink
        w(f'    <li><a{short} href="{e(f["url"])}">{e(f["label"])}</a></li>')
    w("""  </ul>
</footer>
</body>
</html>
""")
    return "\n".join(out)


def main():
    check = "--check" in sys.argv[1:]
    d = json.loads(DATA.read_text(encoding="utf-8"))
    bad = 0
    for lang, path in (("en", STUDIO / "index.html"), ("ja", STUDIO / "ja" / "index.html")):
        new = page(d, lang)
        old = path.read_text(encoding="utf-8") if path.exists() else ""
        if check:
            if new != old:
                print(f"OUT OF SYNC: {path.relative_to(ROOT)} does not match data/studio.json. Run: python3 scripts/build_studio.py")
                bad = 1
            continue
        if new != old:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(new, encoding="utf-8")
            print(f"wrote {path.relative_to(ROOT)}")
        else:
            print(f"no change {path.relative_to(ROOT)}")
    sh = d["shelf"]
    n = f"{len(d['stores'])} stores, {len(sh['floor']) + len(sh['goods']) + 2} pieces, {len(d['work'])} works"
    if check and not bad:
        print(f"in sync — {n}")
    sys.exit(bad)


if __name__ == "__main__":
    main()
