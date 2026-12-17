"""Every Bvby Ash video card must play the song it names (Joona, 2026-11-30: "You have Slowlight in place of Aura. You have Aura
in place of Slowlight"). Asks YouTube's oEmbed endpoint for each card's video title; exit 1 when the card's own title is not in it.
A card whose title can't be read (offline, private) is a failure too: an unchecked embed is not a checked one.
The exception is a card with data-live still in the future: it must be hidden, and it is checked from that moment on.
  python3 scripts/check_embeds.py [bvby-ash/index.html]"""
import html
import json
import re
import subprocess
import sys
from datetime import datetime, timezone


def key(t):
    """Letters and digits only, with "(Festival Version)"-style brackets kept: 'Slow Light' != 'Aura (Festival Version)'."""
    return re.sub(r"[^a-z0-9]+", "", html.unescape(t).lower())


def yt_title(vid):
    r = subprocess.run(["curl", "-s", "-m", "20", f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"],
                       capture_output=True, text=True).stdout
    try:
        return json.loads(r)["title"]
    except (ValueError, KeyError):
        return None


def problems(page, lookup=yt_title, now=None):
    out, now = [], now or datetime.now(timezone.utc)
    for attrs, card in re.findall(r'<article class="set-card"([^>]*)>(.*?)</article>', page, re.S):
        live = re.search(r'data-live="([^"]+)"', attrs)
        waiting = live and datetime.fromisoformat(live.group(1).replace("Z", "+00:00")) > now
        vid, title = re.search(r'data-yt="([^"]+)"', card), re.search(r"<h3[^>]*>(.*?)</h3>", card, re.S)
        if not vid or not title:
            out.append("a card has no video id or no title")
            continue
        name = re.sub(r"<[^>]+>", "", title.group(1)).strip()
        if waiting:
            if " hidden" not in attrs:
                out.append(f"{name}: shown before YouTube publishes it")
            real = name
        else:
            real = lookup(vid.group(1))
        if real is None:
            out.append(f"{name}: {vid.group(1)} could not be read from YouTube")
        elif key(name) not in key(real):
            out.append(f"{name} plays \"{real}\" ({vid.group(1)})")
        if f'aria-label="Play {title.group(1).strip()}' not in card:
            out.append(f"{name}: the play button's label names something else")
    return out


if __name__ == "__main__":
    p = sys.argv[1] if len(sys.argv) > 1 else "bvby-ash/index.html"
    bad = problems(open(p, encoding="utf-8").read())
    print("embeds match their cards: OK" if not bad else "WRONG EMBED: " + "; ".join(bad))
    sys.exit(1 if bad else 0)
