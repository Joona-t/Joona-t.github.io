#!/usr/bin/env python3
"""Write reads/shelf.json, self-hosted reads/covers/*.webp, and reads/index.html inline shelf data.

Sparky Reads keeps the library on Joona's Mac only. This script copies an
allowlist of public fields out of it; everything else (notes, quotes,
reflections, vocab, reading sessions, ids, who edited what) never leaves the
Mac. Only someone with the library on disk can change what the page shows, so
adding and editing books stays Joona's alone; visitors only read.

External cover URLs (Open Library / Google Books) are fetched once at publish
time, resized to crisp Retina WebP thumbnails (reads/covers/<hash12>.webp), and
referenced locally so visitors never wait on archive.org's double-302 zip proxy.

    python3 scripts/publish_reads_shelf.py                  # sync shelf, covers, and inline HTML
    python3 scripts/publish_reads_shelf.py --data DIR       # another Sparky Reads data dir
    python3 scripts/publish_reads_shelf.py --refresh-covers # re-download and re-encode all covers
    python3 scripts/publish_reads_shelf.py --check          # offline check: shelf, HTML & covers synced

Then commit reads/shelf.json, reads/covers/, and reads/index.html and merge as usual.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import io
import json
import ssl
import sys
import time
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

REPO = Path(__file__).resolve().parent.parent
READS = REPO / "reads"
OUT = READS / "shelf.json"
INDEX_HTML = READS / "index.html"
COVERS_DIR = READS / "covers"
DEFAULT_DATA = Path.home() / "Library" / "Application Support" / "LoveSpark" / "Reads"

INLINE_START = "<!-- SHELF-DATA:START -->"
INLINE_END = "<!-- SHELF-DATA:END -->"

# Covers only from the hosts Sparky Reads itself allows (isAllowedCoverUrl).
COVER_HOSTS = {"covers.openlibrary.org", "books.google.com", "books.googleusercontent.com"}
STATUS_ORDER = {"reading": 0, "want": 1, "finished": 2, "dnf": 3}

TARGET_W, TARGET_H, MAX_SIDE = 200, 300, 320
MIN_SIDE = 50
WEBP_QUALITY = 82
WEBP_METHOD = 6


def _date(value) -> str | None:
    return value[:10] if isinstance(value, str) and len(value) >= 10 else None


def _cover_url(url) -> str | None:
    if not isinstance(url, str):
        return None
    u = urlparse(url.strip())
    if u.scheme not in ("http", "https") or u.hostname not in COVER_HOSTS:
        return None
    return u._replace(scheme="https").geturl()


def _cover_key(norm_url: str) -> str:
    return hashlib.sha256(norm_url.encode("utf-8")).hexdigest()[:12]


def _int(value, lo=0, hi=100000):
    return value if isinstance(value, int) and not isinstance(value, bool) and lo <= value <= hi else None


def public_book(b: dict, cover_sources: dict[str, str]) -> dict | None:
    status = b.get("status")
    title = (b.get("title") or "").strip()
    if status not in STATUS_ORDER or not title:
        return None
    pct = b.get("percentComplete")
    pct = round(float(pct)) if isinstance(pct, (int, float)) and not isinstance(pct, bool) else None
    norm_cover = _cover_url(b.get("coverUrl"))
    local_cover = None
    if norm_cover:
        key = _cover_key(norm_cover)
        cover_sources[key] = norm_cover
        local_cover = f"covers/{key}.webp"
    row = {
        "title": title,
        "author": (b.get("author") or "").strip(),
        "status": status,
        "cover": local_cover,
        "series": (b.get("series") or "").strip() or None,
        "seriesPosition": _int(b.get("seriesPosition"), 0, 1000),
        "year": _int(b.get("publishedYear"), 0, 3000),
        "pages": _int(b.get("totalPages")),
        "page": _int(b.get("currentPage")),
        "percent": pct if pct is not None and 0 <= pct <= 100 else None,
        "rating": _int(b.get("rating"), 1, 5),
        "favorite": b.get("isFavorite") is True,
        "started": _date(b.get("dateStarted")),
        "finished": _date(b.get("dateFinished")),
        "added": _date(b.get("dateAdded")),
    }
    if status != "reading":
        row["page"] = None
        row["percent"] = None
    return row


def sort_key(r: dict):
    # reading: furthest along first; want: newest added first; finished: newest finished first
    s = STATUS_ORDER[r["status"]]
    if r["status"] == "reading":
        return (s, -(r["percent"] or 0), r["title"].lower())
    if r["status"] == "finished":
        return (s, "".join(chr(0x10FFFF - ord(c)) for c in (r["finished"] or "")), r["title"].lower())
    return (s, "".join(chr(0x10FFFF - ord(c)) for c in (r["added"] or "")), r["title"].lower())


def build(data_dir: Path) -> tuple[dict, dict[str, str]]:
    books = json.loads((data_dir / "books.json").read_text(encoding="utf-8"))["books"]
    cover_sources: dict[str, str] = {}
    rows = [
        r
        for r in (
            public_book(b, cover_sources)
            for b in (books.values() if isinstance(books, dict) else books)
        )
        if r
    ]
    rows.sort(key=sort_key)
    for r in rows:
        r.pop("added")
    return {"schema": 1, "books": rows}, cover_sources


def render(shelf: dict) -> str:
    return json.dumps(shelf, ensure_ascii=False, indent=1) + "\n"


def render_inline_html(html: str, shelf: dict) -> str:
    s_idx = html.find(INLINE_START)
    e_idx = html.find(INLINE_END)
    if s_idx == -1 or e_idx == -1 or e_idx < s_idx:
        raise RuntimeError(f"Missing {INLINE_START} / {INLINE_END} markers in {INDEX_HTML}")
    compact = json.dumps(shelf, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    replacement = f'{INLINE_START}<script id="shelf-data" type="application/json">{compact}</script>{INLINE_END}'
    return html[:s_idx] + replacement + html[e_idx + len(INLINE_END):]


def _ssl_context() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    try:
        import certifi
        ctx.load_verify_locations(certifi.where())
    except ImportError:
        pass
    return ctx


def _resize_cover(im):
    from PIL import Image

    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        rgba = im.convert("RGBA")
        bg = Image.new("RGBA", rgba.size, (255, 248, 240, 255))
        im = Image.alpha_composite(bg, rgba).convert("RGB")
    else:
        im = im.convert("RGB")

    w, h = im.size
    if w < MIN_SIDE or h < MIN_SIDE:
        raise ValueError(f"placeholder or tiny image: {w}x{h}")

    # Cover-fit to 200x300 Retina box (preserving aspect ratio, never upscaling, capped at MAX_SIDE).
    scale = min(1.0, max(TARGET_W / w, TARGET_H / h))
    scale = min(scale, MAX_SIDE / max(w, h))
    if scale < 1.0:
        nw = max(1, round(w * scale))
        nh = max(1, round(h * scale))
        im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    return im


def _fetch_and_encode(key: str, url: str, dest: Path, ctx: ssl.SSLContext) -> tuple[str, int, tuple[int, int]]:
    from PIL import Image

    req = urllib.request.Request(url, headers={"User-Agent": "LoveSparkReadsPublisher/1.0"})
    last_err: Exception | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=25, context=ctx) as resp:
                raw = resp.read()
            im = _resize_cover(Image.open(io.BytesIO(raw)))
            buf = io.BytesIO()
            im.save(buf, format="WEBP", quality=WEBP_QUALITY, method=WEBP_METHOD)
            webp_bytes = buf.getvalue()
            tmp = dest.with_suffix(".webp.tmp")
            tmp.write_bytes(webp_bytes)
            tmp.replace(dest)
            return key, len(webp_bytes), im.size
        except Exception as e:
            last_err = e
            if attempt < 2:
                time.sleep(0.5 * (3**attempt))
    raise RuntimeError(f"failed to fetch cover {key} ({url}): {last_err}")


def sync_covers(cover_sources: dict[str, str], refresh: bool) -> tuple[int, int]:
    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    needed_files = {f"{k}.webp" for k in cover_sources}

    todo = []
    for key, url in sorted(cover_sources.items()):
        dest = COVERS_DIR / f"{key}.webp"
        if refresh or not dest.exists() or dest.stat().st_size < 500:
            todo.append((key, url, dest))

    fetched = 0
    if todo:
        ctx = _ssl_context()
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            futs = [ex.submit(_fetch_and_encode, k, u, d, ctx) for k, u, d in todo]
            for f in concurrent.futures.as_completed(futs):
                f.result()
                fetched += 1

    pruned = 0
    for existing in list(COVERS_DIR.iterdir()):
        if existing.is_file() and not existing.name.startswith(".") and existing.name not in needed_files:
            existing.unlink()
            pruned += 1

    return fetched, pruned


def check_covers(cover_sources: dict[str, str]) -> list[str]:
    problems: list[str] = []
    needed_files = {f"{k}.webp" for k in cover_sources}
    if not COVERS_DIR.exists():
        if needed_files:
            problems.append("reads/covers/ missing")
        return problems
    for name in sorted(needed_files):
        p = COVERS_DIR / name
        if not p.exists():
            problems.append(f"missing reads/covers/{name}")
        elif p.stat().st_size < 500 or p.read_bytes()[:4] != b"RIFF":
            problems.append(f"invalid WebP reads/covers/{name}")
    on_disk = {p.name for p in COVERS_DIR.iterdir() if p.is_file() and not p.name.startswith(".")}
    for orphan in sorted(on_disk - needed_files):
        problems.append(f"orphan reads/covers/{orphan}")
    return problems


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--data", type=Path, default=DEFAULT_DATA)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--refresh-covers", action="store_true")
    a = ap.parse_args()

    shelf, cover_sources = build(a.data)
    text = render(shelf)
    html_before = INDEX_HTML.read_text(encoding="utf-8")
    html_after = render_inline_html(html_before, shelf)

    if a.check:
        problems: list[str] = []
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            problems.append("reads/shelf.json is out of date")
        if html_before != html_after:
            problems.append("reads/index.html inline #shelf-data is out of date")
        problems.extend(check_covers(cover_sources))
        if problems:
            for p in problems:
                print(f"OUT OF DATE: {p}")
            print("Run: python3 scripts/publish_reads_shelf.py")
            return 1
        print(f"reads/shelf.json, inline HTML, and {len(cover_sources)} local covers are up to date")
        return 0

    fetched, pruned = sync_covers(cover_sources, refresh=a.refresh_covers)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding="utf-8")
    if html_after != html_before:
        INDEX_HTML.write_text(html_after, encoding="utf-8")

    counts: dict[str, int] = {}
    for b in shelf["books"]:
        counts[b["status"]] = counts.get(b["status"], 0) + 1
    total_kb = sum((COVERS_DIR / f"{k}.webp").stat().st_size for k in cover_sources) / 1024
    print(
        f"wrote reads/shelf.json + inline HTML: {sum(counts.values())} books {counts}; "
        f"{len(cover_sources)} local WebP covers ({total_kb:.1f} KB total, {fetched} fetched, {pruned} pruned)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
