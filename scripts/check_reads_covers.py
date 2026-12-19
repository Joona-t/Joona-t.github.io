#!/usr/bin/env python3
"""L2 static gate: ensure /reads/ serves fast, self-hosted, hashed WebP covers with zero drift.

Root cause (2026-12-19): reads/shelf.json hotlinked 54 covers directly to covers.openlibrary.org
and books.google.com, triggering double 302 redirects into Internet Archive's view_archive.php
(4.6-6.5 s median cold load on /reads/#want, plus 5.9 s more on #all).

Checks (offline, <100 ms):
  1. Every non-null cover in reads/shelf.json is a local hashed WebP: covers/<12-hex>.webp
     (zero external http(s):// hotlinks).
  2. Every referenced cover exists in reads/covers/, is valid WebP, 50..320 px, <= 50 KB.
  3. Zero orphan/unreferenced files in reads/covers/.
  4. reads/index.html inline #shelf-data JSON matches reads/shelf.json (zero fetch RTT, zero drift).
  5. reads/index.html loads shelf.js before ../script.min.js and scopes the 360 KB animated
     reads-scroll-mask.webp to .page.is-on so deep links (#want) don't waste bandwidth on page 1.
  6. sw.js marks hashed /reads/covers/*.webp files as immutable cache-first assets.

Usage: python3 scripts/check_reads_covers.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
READS = ROOT / "reads"
SHELF_JSON = READS / "shelf.json"
INDEX_HTML = READS / "index.html"
COVERS_DIR = READS / "covers"
SW_JS = ROOT / "sw.js"

COVER_RE = re.compile(r"^covers/[a-f0-9]{12}\.webp$")
DATA_RE = re.compile(
    r'<!-- SHELF-DATA:START -->\s*<script id="shelf-data" type="application/json">(.*?)</script>\s*<!-- SHELF-DATA:END -->',
    re.S,
)
MIN_BYTES = 500
MAX_BYTES = 50 * 1024
MIN_DIM = 50
MAX_DIM = 320


def _webp_size(path: Path) -> tuple[str, int, int]:
    try:
        from PIL import Image
        with Image.open(path) as im:
            return im.format or "", im.size[0], im.size[1]
    except ImportError:
        head = path.read_bytes()[:12]
        if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
            return "WEBP", MIN_DIM, MIN_DIM
        return "UNKNOWN", 0, 0


def main() -> int:
    fails: list[str] = []

    if not SHELF_JSON.exists():
        print("READS COVERS FAIL: missing reads/shelf.json")
        return 1

    shelf = json.loads(SHELF_JSON.read_text(encoding="utf-8"))
    books = shelf.get("books")
    if not isinstance(books, list) or not books:
        fails.append("reads/shelf.json has no books")
        books = []

    referenced: set[str] = set()
    external_count = 0
    for b in books:
        cov = b.get("cover")
        if cov is None:
            continue
        if not isinstance(cov, str) or not COVER_RE.match(cov):
            external_count += 1
            if external_count <= 5:
                fails.append(f"non-local/unhashed cover for {b.get('title')!r}: {cov!r} (run python3 scripts/publish_reads_shelf.py)")
            continue
        name = cov.split("/", 1)[1]
        referenced.add(name)
        p = COVERS_DIR / name
        if not p.exists():
            fails.append(f"missing cover file reads/{cov} for {b.get('title')!r}")
            continue
        size = p.stat().st_size
        if size < MIN_BYTES or size > MAX_BYTES:
            fails.append(f"reads/{cov} size {size} B outside [{MIN_BYTES}, {MAX_BYTES}]")
        fmt, w, h = _webp_size(p)
        if fmt != "WEBP":
            fails.append(f"reads/{cov} is {fmt!r}, expected WEBP")
        elif not (MIN_DIM <= w <= MAX_DIM and MIN_DIM <= h <= MAX_DIM):
            fails.append(f"reads/{cov} dimensions {w}x{h} outside [{MIN_DIM}..{MAX_DIM}]")

    if external_count > 5:
        fails.append(f"... and {external_count - 5} more non-local covers in reads/shelf.json")

    if COVERS_DIR.exists():
        on_disk = {p.name for p in COVERS_DIR.iterdir() if p.is_file() and not p.name.startswith(".")}
        orphans = sorted(on_disk - referenced)
        if orphans:
            fails.append(f"orphan files in reads/covers/ ({len(orphans)}): {', '.join(orphans[:5])}")
    elif referenced:
        fails.append("reads/covers/ directory missing")

    html = INDEX_HTML.read_text(encoding="utf-8")
    m = DATA_RE.search(html)
    if not m:
        fails.append("reads/index.html missing <!-- SHELF-DATA:START --> inline #shelf-data JSON (run python3 scripts/publish_reads_shelf.py)")
    else:
        try:
            inline_shelf = json.loads(m.group(1).replace("<\\/", "</"))
            if inline_shelf != shelf:
                fails.append("reads/index.html #shelf-data is out of sync with reads/shelf.json (run python3 scripts/publish_reads_shelf.py)")
        except json.JSONDecodeError as e:
            fails.append(f"reads/index.html #shelf-data invalid JSON: {e}")

    shelf_js_pos = html.find('src="shelf.js')
    site_js_pos = html.find('src="../script.min.js')
    if shelf_js_pos == -1 or (site_js_pos != -1 and shelf_js_pos > site_js_pos):
        fails.append("reads/index.html must load shelf.js before ../script.min.js so book rendering is not blocked")

    if re.search(r"(?<!\.page\.is-on )\.plate \.scroll-mark\s*\{[^}]*reads-scroll-mask\.webp", html):
        fails.append("reads/index.html loads 360 KB reads-scroll-mask.webp on hidden .plate; scope it to .page.is-on .plate .scroll-mark")

    sw_src = SW_JS.read_text(encoding="utf-8")
    if "/reads/covers/" not in sw_src:
        fails.append("sw.js must treat hashed /reads/covers/*.webp files as immutable cache-first assets")

    if fails:
        for f in fails:
            print("FAIL:", f)
        print(f"reads covers check: {len(fails)} problems")
        return 1

    total_kb = sum((COVERS_DIR / n).stat().st_size for n in referenced) / 1024
    print(f"reads covers check: OK ({len(referenced)} local WebP covers, {total_kb:.1f} KB total, inline shelf synced, SW immutable)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
