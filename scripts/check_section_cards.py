"""Homepage section card placement check (Joona, 2026-12-18: Kotoba Village belongs in Learning, not Music).

Parses index.html with html.parser and verifies:
  1. #kotoba-promo-card exists exactly once, inside <section id="learning">, never inside <section id="music">.
  2. #music contains the Bvby Ash card (bvby-ash/).
  3. #learning contains #kotoba-promo-card, Depth Feed (depth-feed/), and #walking-atlas-card.

Usage: python3 scripts/check_section_cards.py [index.html]
"""
from html.parser import HTMLParser
import sys


class SectionTracker(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.sections = []    # top-level section ids in document order
        self.cards = []       # (section_id, card_id)
        self.links = []       # (section_id, href)

    def current_section(self):
        for tag, el_id in reversed(self.stack):
            if tag == "section" and el_id:
                return el_id
        return None

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        el_id = d.get("id")
        self.stack.append((tag, el_id))
        if tag == "section" and el_id:
            self.sections.append(el_id)
        sec = self.current_section()
        if el_id in ("molecule-lab-card", "kotoba-promo-card", "walking-atlas-card"):
            self.cards.append((sec, el_id))
        if tag == "a" and d.get("href"):
            self.links.append((sec, d["href"]))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break


def problems(html_text: str) -> list[str]:
    p = SectionTracker()
    p.feed(html_text)
    bad = []
    kotoba = [sec for sec, cid in p.cards if cid == "kotoba-promo-card"]
    if len(kotoba) != 1:
        bad.append(f"expected 1 #kotoba-promo-card, found {len(kotoba)} (sections: {kotoba})")
    elif kotoba[0] != "learning":
        bad.append(f"#kotoba-promo-card is in #{kotoba[0]}, must be in #learning")

    music_links = {href for sec, href in p.links if sec == "music"}
    if "bvby-ash/" not in music_links:
        bad.append("#music is missing the Bvby Ash card (bvby-ash/)")

    learning_links = {href for sec, href in p.links if sec == "learning"}
    if "depth-feed/" not in learning_links:
        bad.append("#learning is missing Depth Feed (depth-feed/)")
    mol = [sec for sec, cid in p.cards if cid == "molecule-lab-card"]
    if mol != ["learning"]:
        bad.append(f"#molecule-lab-card is in {mol}, must be in #learning")
    atlas = [sec for sec, cid in p.cards if cid == "walking-atlas-card"]
    if atlas != ["learning"]:
        bad.append(f"#walking-atlas-card is in {atlas}, must be in #learning")
    if "reading" in p.sections and "music" in p.sections:
        if p.sections.index("music") != p.sections.index("reading") + 1:
            bad.append(f"#music must sit directly underneath #reading (section order: {p.sections})")
    return bad


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) > 1 else "index.html"
    errs = problems(open(path, encoding="utf-8").read())
    print("homepage section cards: OK" if not errs else "WRONG SECTION: " + "; ".join(errs))
    sys.exit(1 if errs else 0)
