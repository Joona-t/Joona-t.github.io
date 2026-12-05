#!/usr/bin/env python3
"""Write reads/shelf.json: the public, read-only view of Joona's Sparky Reads library.

Sparky Reads keeps the library on Joona's Mac only. This script copies an
allowlist of public fields out of it; everything else (notes, quotes,
reflections, vocab, reading sessions, ids, who edited what) never leaves the
Mac. Only someone with the library on disk can change what the page shows, so
adding and editing books stays Joona's alone; visitors only read.

    python3 scripts/publish_reads_shelf.py            # default library path
    python3 scripts/publish_reads_shelf.py --data DIR  # another Sparky Reads data dir
    python3 scripts/publish_reads_shelf.py --check     # fail if shelf.json is out of date

Then commit reads/shelf.json and merge as usual.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from urllib.parse import urlparse

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "reads" / "shelf.json"
DEFAULT_DATA = Path.home() / "Library" / "Application Support" / "LoveSpark" / "Reads"

# Covers only from the hosts Sparky Reads itself allows (isAllowedCoverUrl).
COVER_HOSTS = {"covers.openlibrary.org", "books.google.com", "books.googleusercontent.com"}
STATUS_ORDER = {"reading": 0, "want": 1, "finished": 2, "dnf": 3}


def _date(value) -> str | None:
    return value[:10] if isinstance(value, str) and len(value) >= 10 else None


def _cover(url) -> str | None:
    if not isinstance(url, str):
        return None
    u = urlparse(url.strip())
    if u.scheme not in ("http", "https") or u.hostname not in COVER_HOSTS:
        return None
    return u._replace(scheme="https").geturl()


def _int(value, lo=0, hi=100000):
    return value if isinstance(value, int) and not isinstance(value, bool) and lo <= value <= hi else None


def public_book(b: dict) -> dict | None:
    status = b.get("status")
    title = (b.get("title") or "").strip()
    if status not in STATUS_ORDER or not title:
        return None
    pct = b.get("percentComplete")
    pct = round(float(pct)) if isinstance(pct, (int, float)) and not isinstance(pct, bool) else None
    row = {
        "title": title,
        "author": (b.get("author") or "").strip(),
        "status": status,
        "cover": _cover(b.get("coverUrl")),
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


def build(data_dir: Path) -> dict:
    books = json.loads((data_dir / "books.json").read_text(encoding="utf-8"))["books"]
    rows = [r for r in (public_book(b) for b in (books.values() if isinstance(books, dict) else books)) if r]
    rows.sort(key=sort_key)
    for r in rows:
        r.pop("added")
    return {"schema": 1, "books": rows}


def render(shelf: dict) -> str:
    return json.dumps(shelf, ensure_ascii=False, indent=1) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--data", type=Path, default=DEFAULT_DATA)
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    text = render(build(a.data))
    if a.check:
        same = OUT.exists() and OUT.read_text(encoding="utf-8") == text
        print("reads/shelf.json is up to date" if same else "reads/shelf.json is out of date: run scripts/publish_reads_shelf.py")
        return 0 if same else 1
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding="utf-8")
    counts = {}
    for b in json.loads(text)["books"]:
        counts[b["status"]] = counts.get(b["status"], 0) + 1
    print(f"wrote reads/shelf.json: {sum(counts.values())} books {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
