"""Bvby Ash video cards must run newest first within each section, with Transmissions (#sets) showcased before
Full Albums (#albums) (Joona, 2026-11-22 & 2027-01-02). Reads the date in each set-card's set-meta line per
section; exit 1 and name any section or cards out of order.
  python3 scripts/check_set_order.py [bvby-ash/index.html]"""
import re
import sys
from datetime import datetime

p = sys.argv[1] if len(sys.argv) > 1 else "bvby-ash/index.html"
html = open(p, encoding="utf-8").read()

sections = re.findall(r'<section\b[^>]*\bid="([^"]+)"[^>]*>(.*?)</section>', html, re.S)
ids = [sid for sid, _ in sections]
bad = []
if "sets" in ids and "albums" in ids and ids.index("sets") > ids.index("albums"):
    bad.append(f"#sets (Transmissions) must appear before #albums (Full Albums); got order {ids}")

total = 0
for sid, body in sections:
    metas = re.findall(r'<p class="set-meta">.*?(\d{1,2} [A-Z][a-z]{2} \d{4})', body)
    if not metas:
        continue
    total += len(metas)
    dates = [datetime.strptime(m, "%d %b %Y") for m in metas]
    for i in range(len(dates) - 1):
        if dates[i] < dates[i + 1]:
            bad.append(f"#{sid}: {metas[i]} card above the newer {metas[i + 1]} card")

print(f"{total} video cards, " + ("newest first per section (Transmissions first): OK" if not bad else "OUT OF ORDER: " + "; ".join(bad)))
sys.exit(1 if bad else 0)
