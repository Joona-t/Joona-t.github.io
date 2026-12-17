"""The homepage button panel keeps its ends (Joona, 2026-12-17: "put LoveSpark Studio last ... Raw thought and Aaron
always comes first"). Aaron Swartz · Raw Thought is the first button, LoveSpark Studio the last; new ones go between.
  python3 scripts/check_hero_order.py [index.html]"""
import re, sys
FIRST, LAST = "https://lovespark.love/raw-thought-reader/", "/studio/"
html = open(sys.argv[1] if len(sys.argv) > 1 else "index.html", encoding="utf-8").read()
panel = re.search(r'<div class="hero-cta-group">(.*?)</div>', html, re.S)
links = re.findall(r'<a href="([^"]+)"', panel.group(1)) if panel else []
bad = [] if links else ["no buttons found in .hero-cta-group"]
if links and links[0] != FIRST: bad.append(f"first button is {links[0]}, must be Aaron Swartz · Raw Thought ({FIRST})")
if links and links[-1] != LAST: bad.append(f"last button is {links[-1]}, must be LoveSpark Studio ({LAST})")
print(f"{len(links)} homepage buttons, " + ("order OK" if not bad else "WRONG ORDER: " + "; ".join(bad)))
sys.exit(1 if bad else 0)
