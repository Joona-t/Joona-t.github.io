#!/usr/bin/env python3
"""Draws the engraved eye for the OpenAI Watch hero (openai-watch/assets/eye.svg).

Original artwork, generated: ink lines and halftone dots on a transparent ground, printed on the
red field beside the title. The picture has a margin on every side so no stroke is cut by its
edge. The iris drifts slowly from side to side and the pupil widens and narrows (CSS inside the
file, so it runs when the file is shown with <img>), and each 20 second cycle ends with a blink:
the upper lid, its lashes and the opening's clip morph down onto the lower lid and back (SMIL,
because CSS cannot morph a path in every browser). A picture cannot be relied on to see the
visitor's reduced-motion setting, so a second file without the motion is written beside it and
the page picks between them with <picture media>. Deterministic (fixed seed).

    python3 scripts/make_openai_watch_eye.py            # writes openai-watch/assets/eye.svg and eye-still.svg
"""
import math, random, re, sys
from pathlib import Path

W, H = 1600, 1000
INK = "#120d0b"
rnd = random.Random(1984)

def bez(p0, c1, c2, p3, t):
    u = 1 - t
    return (u**3*p0[0] + 3*u*u*t*c1[0] + 3*u*t*t*c2[0] + t**3*p3[0],
            u**3*p0[1] + 3*u*u*t*c1[1] + 3*u*t*t*c2[1] + t**3*p3[1])

def bez_d(p0, c1, c2, p3, t):
    u = 1 - t
    return (3*u*u*(c1[0]-p0[0]) + 6*u*t*(c2[0]-c1[0]) + 3*t*t*(p3[0]-c2[0]),
            3*u*u*(c1[1]-p0[1]) + 6*u*t*(c2[1]-c1[1]) + 3*t*t*(p3[1]-c2[1]))

def f(v): return f"{v:.1f}".rstrip("0").rstrip(".")
def cubic(p0, c1, c2, p3): return f"M{f(p0[0])} {f(p0[1])}C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p3[0])} {f(p3[1])}"

INNER, OUTER = (255, 575), (1385, 505)
UP = (INNER, (470, 290), (990, 235), OUTER)          # upper lid
LO = (INNER, (520, 735), (1060, 760), OUTER)         # lower lid
IRIS, R, PUPIL = (805, 500), 196, 80

def shifted(curve, i, up=True):
    """The i-th engraving line outside the lid: the lid curve pushed away from the eye."""
    s = -1 if up else 1
    p0, c1, c2, p3 = curve
    return ((p0[0] - 15*i, p0[1] + s*5*i), (c1[0] - 7*i, c1[1] + s*27*i),
            (c2[0] + 7*i, c2[1] + s*27*i), (p3[0] + 17*i, p3[1] + s*9*i))

def dash(i, n):
    """Longer gaps the further a line is from the eye, so the tone fades like an engraving."""
    k = i / n
    if k < 0.22: return None
    a = 70 * (1 - k) + 10
    return " ".join(f(v) for v in (a * rnd.uniform(.7, 1.3), 5 + 16*k, a * rnd.uniform(.3, .8), 4 + 20*k))

MX, MY = 60, 40                                         # margin: brow strokes and outer lines run past 0..W
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-MX} {-MY} {W + 2*MX} {H + 2*MY}" fill="none" stroke="{INK}" stroke-linecap="round">']
back = f"C{f(LO[2][0])} {f(LO[2][1])} {f(LO[1][0])} {f(LO[1][1])} {f(INNER[0])} {f(INNER[1])}Z"
opening, shut = cubic(*UP) + back, cubic(*LO) + back      # shut: the upper edge lies on the lower lid

# The blink. It starts once the iris is back in the middle (the gaze rests from 94% of its 20 s),
# closes in 0.16 s and opens in 0.34 s. Each morph goes between two paths with the same commands.
BLINK_AT, BLINK_DUR = 19.2, 0.5
def blink(open_d, shut_d, first=False):
    begin = f'id="b" begin="{BLINK_AT}s;b.begin+20s"' if first else 'begin="b.begin"'
    return (f'<animate attributeName="d" {begin} dur="{BLINK_DUR}s" calcMode="spline" keyTimes="0;0.32;1" '
            f'keySplines="0.4 0 1 1;0.6 0 0.4 1" values="{open_d};{shut_d};{open_d}"/>')

out.append(f'<defs><clipPath id="o"><path d="{opening}">{blink(opening, shut, first=True)}</path></clipPath>'
           f'<mask id="s"><rect x="{-MX}" y="{-MY}" width="{W + 2*MX}" height="{H + 2*MY}" fill="#fff"/>'
           f'<circle class="gaze" cx="{IRIS[0]}" cy="{IRIS[1]}" r="{R+6}" fill="#000"/></mask></defs>')
# Motion: one 20 second look to each side with rests between, and a slow pupil. The hole in the
# shading mask carries the same class, so the shadow lines never cross the moving iris.
STYLE_AT = len(out)
out.append("<style>"
           ".gaze{animation:gaze 20s ease-in-out infinite}"
           ".pupil{transform-box:fill-box;transform-origin:center;animation:pupil 10s ease-in-out infinite alternate}"
           "@keyframes gaze{0%,10%{transform:translate(0,0)}28%,42%{transform:translate(-54px,5px)}"
           "62%,76%{transform:translate(46px,-3px)}94%,100%{transform:translate(0,0)}}"
           "@keyframes pupil{from{transform:scale(1)}to{transform:scale(1.16)}}"
           "@media (prefers-reduced-motion:reduce){.gaze,.pupil{animation:none}}"
           "</style>")

# 1. skin above the eye: flowing engraving lines up to the brow
N = 13
for i in range(1, N + 1):
    c = shifted(UP, i)
    w = 4.6 - 3.2 * (i / N)
    if i == 2: w = 7.5                                   # the lid crease
    d = dash(i, N)
    out.append(f'<path d="{cubic(*c)}" stroke-width="{f(w)}"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")

# 2. under the eye: a few lines, then halftone takes over
for i in range(1, 5):
    c = shifted(LO, i, up=False)
    d = dash(i + 1, 6)
    out.append(f'<path d="{cubic(*c)}" stroke-width="{f(3.6 - .6*i)}"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")

# 3. brow: dense tapered strokes along an arc
brow = ((300, 300), (520, 60), (1060, 20), (1420, 250))
wedges = []
for k in range(300):
    t = rnd.uniform(0.02, 0.98)
    x, y = bez(*brow, t); dx, dy = bez_d(*brow, t); L = math.hypot(dx, dy); dx, dy = dx/L, dy/L
    nx, ny = -dy, dx
    off = rnd.uniform(-40, 40) * (0.35 + math.sin(math.pi * t) * 0.8)
    x, y = x + nx*off, y + ny*off
    ln = rnd.uniform(70, 150) * (0.55 + 0.6*math.sin(math.pi*t)); tilt = rnd.uniform(-.24, -.1)
    ex, ey = x + (dx*math.cos(tilt) - dy*math.sin(tilt))*ln, y + (dx*math.sin(tilt) + dy*math.cos(tilt))*ln
    wd = rnd.uniform(1.8, 4.2)
    wedges.append(f"M{f(x - nx*wd)} {f(y - ny*wd)}L{f(ex)} {f(ey)}L{f(x + nx*wd)} {f(y + ny*wd)}Z")
out.append(f'<path d="{"".join(wedges)}" fill="{INK}" stroke="none"/>')

# 4. white of the eye: shadow under the upper lid and into both corners, never over the iris
out.append('<g clip-path="url(#o)" mask="url(#s)">')
for i in range(1, 6):
    p0, c1, c2, p3 = UP
    c = (p0, (c1[0], c1[1] + 20*i), (c2[0], c2[1] + 20*i), p3)
    out.append(f'<path d="{cubic(*c)}" stroke-width="{f(4.6 - .7*i)}" stroke-dasharray="{f(120 - 18*i)} {f(8 + 12*i)} {f(50 - 7*i)} {f(10 + 12*i)}"/>')
for j in range(14):
    r = 300 + 24*j                                         # arcs centred on the iris: heavier toward the corners
    out.append(f'<circle cx="{IRIS[0]}" cy="{IRIS[1]}" r="{r}" stroke-width="{f(1.4 + .26*j)}" stroke-dasharray="{f(18 + 5*j)} {f(max(4, 30 - 2*j))}"/>')
out.append("</g>")

# 5. iris and pupil, cut by the lids
out.append('<g clip-path="url(#o)"><g class="gaze">')
out.append(f'<circle cx="{IRIS[0]}" cy="{IRIS[1]}" r="{R}" stroke-width="11"/>')
spokes = []
for k in range(132):
    a = 2*math.pi*k/132 + rnd.uniform(-.012, .012)
    r0 = PUPIL + rnd.uniform(6, 26); r1 = R - rnd.uniform(10, 46)
    if k % 3 == 0: r1 = R - 6
    spokes.append(f"M{f(IRIS[0] + r0*math.cos(a))} {f(IRIS[1] + r0*math.sin(a))}L{f(IRIS[0] + r1*math.cos(a))} {f(IRIS[1] + r1*math.sin(a))}")
out.append(f'<path d="{"".join(spokes)}" stroke-width="2.6"/>')
for r, da in ((R - 22, "3 9"), (R - 50, "14 7 4 7"), (PUPIL + 34, "2 7")):
    out.append(f'<circle cx="{IRIS[0]}" cy="{IRIS[1]}" r="{r}" stroke-width="4" stroke-dasharray="{da}"/>')
# the lid's shadow across the top of the iris
out.append(f'<path d="M{IRIS[0]-R} {IRIS[1]-40}A{R} {R} 0 0 1 {IRIS[0]+R} {IRIS[1]-40}" stroke-width="46" stroke-dasharray="5 4" stroke-linecap="butt" opacity="1"/>')
out.append(f'<circle class="pupil" cx="{IRIS[0]}" cy="{IRIS[1]}" r="{PUPIL}" fill="{INK}" stroke="none"/>')
out.append("</g></g>")

# 5b. lid skin for the blink: engraved lines folded up under the heavy lid while the eye is open,
#     which fan down across the eye as it shuts, so a closed eye shows lid skin, not an empty almond.
def between(k, lift=0):
    """The curve a fraction k of the way from the upper lid to the lower lid (shared corners)."""
    (p0, a1, a2, p3), (_, b1, b2, _) = UP, LO
    return (p0, (a1[0] + (b1[0]-a1[0])*k, a1[1] + (b1[1]-a1[1])*k - lift),
            (a2[0] + (b2[0]-a2[0])*k, a2[1] + (b2[1]-a2[1])*k - lift), p3)
# The lines exist only during a blink: at the corners the lid's ink is a hairline and would not
# cover them, so while the eye is open they are not drawn at all.
folded = cubic(*between(0, lift=10))
out.append(f'<g visibility="hidden"><set attributeName="visibility" to="visible" begin="b.begin" dur="{BLINK_DUR}s"/>')
for i, k in enumerate((0.14, 0.3, 0.46, 0.61, 0.75, 0.87)):
    w = 2.2 + 0.32 * i                                   # heavier toward the lash line
    dash = "" if i >= 3 else f' stroke-dasharray="{f(70 + 30*i)} {f(14 - 3*i)} {f(30 + 10*i)} {f(12 - 3*i)}"'
    out.append(f'<path d="{folded}" stroke-width="{f(w)}"{dash}>{blink(folded, cubic(*between(k)))}</path>')
out.append("</g>")

# 6. lids: a heavy tapered upper lid, a fine lower one, the tear duct
def lid(curve, thick, s):
    pts_a = [bez(*curve, t/40) for t in range(41)]
    pts_b = []
    for t in range(40, -1, -1):
        x, y = bez(*curve, t/40); dx, dy = bez_d(*curve, t/40); L = math.hypot(dx, dy)
        k = thick * math.sin(math.pi * t/40) ** 0.8 + 2
        pts_b.append((x + s*(-dy/L)*k * -1, y + s*(dx/L)*k * -1))
    return "M" + "L".join(f"{f(x)} {f(y)}" for x, y in pts_a + pts_b) + "Z"
out.append(f'<path d="{lid(UP, 21, 1)}" fill="{INK}" stroke="none">{blink(lid(UP, 21, 1), lid(LO, 12, 1))}</path>')
out.append(f'<path d="{lid(LO, 6, -1)}" fill="{INK}" stroke="none"/>')
out.append(f'<path d="M{INNER[0]+4} {INNER[1]}q-44 6 -70 34q40 -4 66 -18" fill="{INK}" stroke="none"/>')

# 7. lashes. The upper row is drawn twice from the same random draws: open on the upper lid, and
#    shut on the lower lid pointing down, so the blink can morph one into the other.
draws = [(rnd.uniform(-.006, .006), rnd.uniform(46, 78)) for k in range(58)]
def upper_lashes(curve, shut=False):
    parts = []
    for k, (jitter, length) in enumerate(draws):
        t = 0.07 + 0.9 * k/57 + jitter
        x, y = bez(*curve, t); dx, dy = bez_d(*curve, t); L = math.hypot(dx, dy); dx, dy = dx/L, dy/L
        nx, ny = (-dy, dx) if shut else (dy, -dx)          # away from the eye: down when shut, up when open
        lean = (t - 0.42) * 1.5
        ax, ay = nx + dx*lean, ny + dy*lean; m = math.hypot(ax, ay); ax, ay = ax/m, ay/m
        ln = length * (0.55 + 0.8*math.sin(math.pi * min(1, t*1.08)) ** .7) * (0.62 if shut else 1)
        cx_, cy_ = x + ax*ln*.5 + dx*10*lean, y + ay*ln*.5 + 4
        ex, ey = x + ax*ln + dx*26*lean, y + ay*ln
        parts.append(f"M{f(x - dx*4.2)} {f(y - dy*4.2)}Q{f(cx_)} {f(cy_)} {f(ex)} {f(ey)}Q{f(cx_ + dx*5)} {f(cy_ + dy*5)} {f(x + dx*4.2)} {f(y + dy*4.2)}Z")
    return "".join(parts)
out.append(f'<path d="{upper_lashes(UP)}" fill="{INK}" stroke="none">{blink(upper_lashes(UP), upper_lashes(LO, shut=True))}</path>')
lash = []
for k in range(26):
    t = 0.2 + 0.72 * k/25
    x, y = bez(*LO, t); dx, dy = bez_d(*LO, t); L = math.hypot(dx, dy); dx, dy = dx/L, dy/L
    nx, ny = -dy, dx
    lean = (t - 0.4) * 1.1; ln = rnd.uniform(16, 30)
    ex, ey = x + (nx + dx*lean)*ln, y + (ny + dy*lean)*ln
    lash.append(f"M{f(x - dx*2.4)} {f(y - dy*2.4)}L{f(ex)} {f(ey)}L{f(x + dx*2.4)} {f(y + dy*2.4)}Z")
out.append(f'<path d="{"".join(lash)}" fill="{INK}" stroke="none"/>')

# 8. halftone: dots that shrink with distance from the eye, on a 45 degree screen, below and to the sides
levels = {}
step = 23
for row in range(-10, 90):
    for col in range(-10, 120):
        x = col * step + (row % 2) * step / 2; y = row * step / 2 + 380
        if not (0 <= x <= W and 0 <= y <= H): continue
        d = math.hypot((x - 820) / 690, (y - 540) / 262)
        if d < 1.0: continue
        edge = (y - (600 - abs(x - 820) * 0.5)) / 190      # the skin above the eye stays line work
        if edge <= 0: continue
        tone = max(0.0, 1 - (d - 1.0) / 0.78) ** 1.2 * min(1.0, edge)
        # The dots die away along an oval inside the picture, so the halftone has no straight edge.
        tone *= max(0.0, min(1.0, (1 - math.hypot((x - 820) / 800, (y - 575) / 440)) / 0.3))
        if tone < 0.08: continue
        q = round(tone * 10 * 2) / 2
        levels.setdefault(q, []).append(f"M{f(x)} {f(y)}h0")
for q, pts in sorted(levels.items()):
    out.append(f'<path d="{"".join(pts)}" stroke-width="{f(q + 1.5)}"/>')

out.append("</svg>")
target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "openai-watch" / "assets" / "eye.svg"
target.write_text("\n".join(out) + "\n")
still = target.with_name(target.stem + "-still.svg")
still.write_text(re.sub(r"<(?:animate|set)\b[^>]*/>", "", "\n".join(out[:STYLE_AT] + out[STYLE_AT + 1:])) + "\n")
print(target.name, len("\n".join(out)), "bytes;", still.name, "written without the motion")
