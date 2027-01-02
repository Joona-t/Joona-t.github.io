#!/usr/bin/env python3
"""Draws the 1984 segmented-ring watching eye for Anthropic Watch (anthropic-watch/assets/eye.svg).

Original vector artwork inspired by the classic segmented-sunburst surveillance eye poster:
a circular aperture holding an intense engraved staring eye (heavy brow shadow, crisp sclera,
spoked iris with zero highlight square, dilating pupil, natural 20s SMIL blink), surrounded by
concentric rings of staggered dark-ink radial blocks radiating outward at uneven lengths.

Deterministic (fixed seed 198401). Writes both:
  - anthropic-watch/assets/eye.svg       (animated gaze, pupil, slow ring turn, 20s blink)
  - anthropic-watch/assets/eye-still.svg (zero motion, for prefers-reduced-motion via <picture>)

Usage:
    python3 scripts/make_anthropic_watch_eye.py [output-svg-path]
"""
import math
import random
import re
import sys
from pathlib import Path

SIZE = 1200
CX, CY = SIZE / 2.0, SIZE / 2.0
INK = "#120d0b"
BONE = "#f4e6cc"
CRIMSON_DEEP = "#6c100d"
CRIMSON_MID = "#961813"
R_CORE = 242.0  # circular aperture radius holding the watching eye
rnd = random.Random(198401)


def f(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def bez(p0, c1, c2, p3, t):
    u = 1.0 - t
    return (
        u**3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * p3[0],
        u**3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * p3[1],
    )


def bez_d(p0, c1, c2, p3, t):
    u = 1.0 - t
    return (
        3 * u * u * (c1[0] - p0[0]) + 6 * u * t * (c2[0] - c1[0]) + 3 * t * t * (p3[0] - c2[0]),
        3 * u * u * (c1[1] - p0[1]) + 6 * u * t * (c2[1] - c1[1]) + 3 * t * t * (p3[1] - c2[1]),
    )


def cubic(p0, c1, c2, p3) -> str:
    return f"M{f(p0[0])} {f(p0[1])}C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p3[0])} {f(p3[1])}"


def arc_block(cx, cy, r0, r1, a0, a1) -> str:
    """Annular sector (segmented radial block) from radius r0..r1, angle a0..a1 (radians)."""
    x0, y0 = cx + r0 * math.cos(a0), cy + r0 * math.sin(a0)
    x1, y1 = cx + r1 * math.cos(a0), cy + r1 * math.sin(a0)
    x2, y2 = cx + r1 * math.cos(a1), cy + r1 * math.sin(a1)
    x3, y3 = cx + r0 * math.cos(a1), cy + r0 * math.sin(a1)
    return (
        f"M{f(x0)} {f(y0)}L{f(x1)} {f(y1)}"
        f"A{f(r1)} {f(r1)} 0 0 1 {f(x2)} {f(y2)}"
        f"L{f(x3)} {f(y3)}"
        f"A{f(r0)} {f(r0)} 0 0 0 {f(x0)} {f(y0)}Z"
    )


# Eye anatomy inside the circular portal (centered at CX, CY = 600, 600)
# Intense hooded gaze matching the Orwellian 1984 cover: flat heavy upper lid, alert lower lid
INNER = (CX - 188, CY + 26)
OUTER = (CX + 194, CY + 6)
UP = (INNER, (CX - 98, CY - 78), (CX + 76, CY - 84), OUTER)
LO = (INNER, (CX - 84, CY + 96), (CX + 86, CY + 94), OUTER)
IRIS_X, IRIS_Y = CX + 4, CY + 8
IRIS_R, PUPIL_R = 76, 33

back = f"C{f(LO[2][0])} {f(LO[2][1])} {f(LO[1][0])} {f(LO[1][1])} {f(INNER[0])} {f(INNER[1])}Z"
opening = cubic(*UP) + back
shut = cubic(*LO) + back

BLINK_AT, BLINK_DUR = 19.2, 0.5


def blink(open_d: str, shut_d: str, first: bool = False) -> str:
    begin = f'id="b" begin="{BLINK_AT}s;b.begin+20s"' if first else 'begin="b.begin"'
    return (
        f'<animate attributeName="d" {begin} dur="{BLINK_DUR}s" calcMode="spline" '
        f'keyTimes="0;0.32;1" keySplines="0.4 0 1 1;0.6 0 0.4 1" '
        f'values="{open_d};{shut_d};{open_d}"/>'
    )


def between(k: float, lift: float = 0.0):
    (p0, a1, a2, p3), (_, b1, b2, _) = UP, LO
    return (
        p0,
        (a1[0] + (b1[0] - a1[0]) * k, a1[1] + (b1[1] - a1[1]) * k - lift),
        (a2[0] + (b2[0] - a2[0]) * k, a2[1] + (b2[1] - a2[1]) * k - lift),
        p3,
    )


def lid_shape(curve, thick: float, s: float) -> str:
    pts_a = [bez(*curve, t / 36) for t in range(37)]
    pts_b = []
    for t in range(36, -1, -1):
        x, y = bez(*curve, t / 36)
        dx, dy = bez_d(*curve, t / 36)
        L = math.hypot(dx, dy)
        k = thick * (math.sin(math.pi * t / 36) ** 0.78) + 2.0
        pts_b.append((x + s * (-dy / L) * k * -1, y + s * (dx / L) * k * -1))
    return "M" + "L".join(f"{f(x)} {f(y)}" for x, y in pts_a + pts_b) + "Z"


out = [
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" fill="none">'
]

# Defs: circular portal clip, blinking eye opening clip, dark vignette radial gradient
out.append(
    "<defs>"
    f'<clipPath id="portal"><circle cx="{f(CX)}" cy="{f(CY)}" r="{f(R_CORE)}"/></clipPath>'
    f'<clipPath id="irisClip"><circle cx="{f(IRIS_X)}" cy="{f(IRIS_Y)}" r="{f(IRIS_R)}"/></clipPath>'
    f'<clipPath id="o"><path d="{opening}">{blink(opening, shut, first=True)}</path></clipPath>'
    f'<radialGradient id="skin" cx="48%" cy="54%" r="58%">'
    f'<stop offset="0%" stop-color="#8b221c"/>'
    f'<stop offset="56%" stop-color="#4e100d"/>'
    f'<stop offset="100%" stop-color="{INK}"/>'
    "</radialGradient>"
    f'<radialGradient id="sclera" cx="50%" cy="52%" r="55%">'
    f'<stop offset="0%" stop-color="{BONE}"/>'
    f'<stop offset="68%" stop-color="#d8bfa3"/>'
    f'<stop offset="100%" stop-color="#7d3a30"/>'
    "</radialGradient>"
    f'<radialGradient id="irisGrad" cx="50%" cy="48%" r="52%">'
    f'<stop offset="0%" stop-color="{INK}"/>'
    f'<stop offset="58%" stop-color="#4a1410"/>'
    f'<stop offset="86%" stop-color="#8b231b"/>'
    f'<stop offset="100%" stop-color="{INK}"/>'
    "</radialGradient>"
    "</defs>"
)

STYLE_AT = len(out)
out.append(
    "<style>"
    ".gaze{animation:gaze 20s ease-in-out infinite}"
    ".pupil{transform-box:fill-box;transform-origin:center;animation:pupil 10s ease-in-out infinite alternate}"
    ".rings-outer{transform-origin:600px 600px;animation:spinSlow 140s linear infinite}"
    ".rings-inner{transform-origin:600px 600px;animation:spinRev 180s linear infinite}"
    "@keyframes gaze{0%,10%{transform:translate(0,0)}28%,42%{transform:translate(-26px,2px)}"
    "62%,76%{transform:translate(22px,-2px)}94%,100%{transform:translate(0,0)}}"
    "@keyframes pupil{from{transform:scale(1)}to{transform:scale(1.18)}}"
    "@keyframes spinSlow{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}"
    "@keyframes spinRev{from{transform:rotate(0deg)}to{transform:rotate(-360deg)}}"
    "@media (prefers-reduced-motion:reduce){.gaze,.pupil,.rings-outer,.rings-inner{animation:none}}"
    "</style>"
)

# 1. SEGMENTED RADIAL SUNBURST RINGS (iconic 1984 cover motif!)
# 36 radial rays; inner 4 rings move very slowly one way, outer staggered rays drift subtly the other
N_RAYS = 36
RING_STEP = 31.0
RING_GAP = 10.5
START_R = R_CORE + 16.0

# Deterministic dramatic ray lengths (5 to 10 segments, alternating long/short organic silhouette like the 1984 poster)
ray_lengths = []
for i in range(N_RAYS):
    wave = 1.6 * math.sin(i * 0.65) + 1.1 * math.cos(i * 1.45)
    seg = int(round(7.3 + wave + rnd.uniform(-1.3, 1.3)))
    ray_lengths.append(max(5, min(10, seg)))

inner_blocks = []
outer_blocks = []
ray_angle = 2.0 * math.pi / N_RAYS

for i, n_segs in enumerate(ray_lengths):
    center_a = i * ray_angle
    for s in range(n_segs):
        r0 = START_R + s * RING_STEP
        r1 = r0 + (RING_STEP - RING_GAP)
        # Keep angular block width crisp and visually balanced as radius grows
        half_w = (ray_angle * 0.34) * (1.0 - 0.025 * s)
        a0 = center_a - half_w
        a1 = center_a + half_w
        path_d = arc_block(CX, CY, r0, r1, a0, a1)
        if s < 4:
            inner_blocks.append(path_d)
        else:
            outer_blocks.append(path_d)

out.append(f'<g class="rings-inner"><path d="{"".join(inner_blocks)}" fill="{INK}"/></g>')
out.append(f'<g class="rings-outer"><path d="{"".join(outer_blocks)}" fill="{INK}"/></g>')

# 2. CIRCULAR APERTURE HOLDING THE STARING WATCHING EYE
out.append('<g clip-path="url(#portal)">')
out.append(f'<circle cx="{f(CX)}" cy="{f(CY)}" r="{f(R_CORE)}" fill="url(#skin)"/>')

# Engraved dark skin/brow hatching above and below the eye inside the circle
brow_lines = []
for i in range(1, 16):
    dy = -16 * i
    p0 = (CX - 250, CY - 20 + dy * 0.65)
    c1 = (CX - 110, CY - 102 + dy * 0.95)
    c2 = (CX + 100, CY - 108 + dy * 0.95)
    p3 = (CX + 250, CY - 24 + dy * 0.65)
    w = 3.2 + (i * 0.45 if i < 8 else (16 - i) * 0.4)
    dash = "" if i < 5 else f' stroke-dasharray="{f(46 + rnd.uniform(-12, 16))} {f(8 + i * 0.7)}"'
    brow_lines.append(
        f'<path d="{cubic(p0, c1, c2, p3)}" stroke="{INK}" stroke-width="{f(w)}" stroke-linecap="round"{dash}/>'
    )
out.append("\n".join(brow_lines))

# Heavy brooding upper brow shadow + hair strokes (signature 1984 scowl!)
brow_arc = ((CX - 225, CY - 92), (CX - 85, CY - 188), (CX + 95, CY - 196), (CX + 235, CY - 112))
brow_hairs = []
for _ in range(210):
    t = rnd.uniform(0.02, 0.98)
    x, y = bez(*brow_arc, t)
    dx, dy = bez_d(*brow_arc, t)
    L = math.hypot(dx, dy)
    dx, dy = dx / L, dy / L
    nx, ny = -dy, dx
    off = rnd.uniform(-34, 34) * (0.45 + 0.65 * math.sin(math.pi * t))
    x += nx * off
    y += ny * off
    ln = rnd.uniform(28, 66)
    tilt = rnd.uniform(-0.28, -0.06)
    ex = x + (dx * math.cos(tilt) - dy * math.sin(tilt)) * ln
    ey = y + (dx * math.sin(tilt) + dy * math.cos(tilt)) * ln
    wd = rnd.uniform(1.6, 3.8)
    brow_hairs.append(f"M{f(x - nx*wd)} {f(y - ny*wd)}L{f(ex)} {f(ey)}L{f(x + nx*wd)} {f(y + ny*wd)}Z")
out.append(f'<path d="{"".join(brow_hairs)}" fill="{INK}"/>')

# Deep dark shadow pocket under the brow bone right above the eye
out.append(
    f'<path d="M{f(CX-240)} {f(CY-95)}Q{f(CX)} {f(CY-145)} {f(CX+240)} {f(CY-105)}'
    f'L{f(CX+240)} {f(CY+10)}Q{f(CX)} {f(CY-68)} {f(CX-240)} {f(CY+22)}Z" fill="{INK}" opacity="0.62"/>'
)

# Subtle engraved under-eye cheek lines + stipple dots
under_lines = []
for i in range(1, 9):
    dy = 18 * i
    p0 = (CX - 220, CY + 40 + dy * 0.55)
    c1 = (CX - 90, CY + 102 + dy * 0.92)
    c2 = (CX + 90, CY + 100 + dy * 0.92)
    p3 = (CX + 225, CY + 32 + dy * 0.55)
    w = max(1.6, 4.2 - i * 0.3)
    dash = f' stroke-dasharray="{f(44 - i*3)} {f(7 + i*1.4)} {f(18)} {f(9 + i*1.2)}"'
    under_lines.append(
        f'<path d="{cubic(p0, c1, c2, p3)}" stroke="{INK}" stroke-width="{f(w)}" stroke-linecap="round"{dash}/>'
    )
out.append("\n".join(under_lines))

# 3. EYE WHITE (SCLERA), IRIS & PUPIL (CLIPPED BY BLINKING LIDS)
out.append('<g clip-path="url(#o)">')
out.append(f'<rect x="{f(CX-250)}" y="{f(CY-160)}" width="500" height="320" fill="url(#sclera)"/>')

# Fine corner shadow engraving in the sclera
sclera_sh = []
for i in range(1, 5):
    c = (UP[0], (UP[1][0], UP[1][1] + 12 * i), (UP[2][0], UP[2][1] + 12 * i), UP[3])
    sclera_sh.append(
        f'<path d="{cubic(*c)}" stroke="{INK}" stroke-width="{f(3.8 - 0.6*i)}" '
        f'stroke-dasharray="{f(52 - 7*i)} {f(9 + 5*i)}" opacity="0.55"/>'
    )
out.append("\n".join(sclera_sh))

# Moving iris & dilating pupil (zero white highlight square!)
out.append('<g class="gaze">')
out.append(f'<circle cx="{f(IRIS_X)}" cy="{f(IRIS_Y)}" r="{f(IRIS_R)}" fill="url(#irisGrad)" stroke="{INK}" stroke-width="6"/>')
spokes = []
for k in range(96):
    a = 2.0 * math.pi * k / 96.0 + rnd.uniform(-0.015, 0.015)
    r0 = PUPIL_R + rnd.uniform(3, 12)
    r1 = IRIS_R - rnd.uniform(5, 22)
    if k % 3 == 0:
        r1 = IRIS_R - 3
    spokes.append(
        f"M{f(IRIS_X + r0*math.cos(a))} {f(IRIS_Y + r0*math.sin(a))}"
        f"L{f(IRIS_X + r1*math.cos(a))} {f(IRIS_Y + r1*math.sin(a))}"
    )
out.append(f'<path d="{"".join(spokes)}" stroke="{INK}" stroke-width="1.9" stroke-linecap="round" opacity="0.88"/>')
out.append(f'<circle cx="{f(IRIS_X)}" cy="{f(IRIS_Y)}" r="{f(IRIS_R - 14)}" stroke="{BONE}" stroke-width="1.5" stroke-dasharray="3 11" opacity="0.32"/>')
# Upper lid shadow cast strictly inside the top of the iris (zero sclera overhang)
out.append(
    f'<g clip-path="url(#irisClip)"><path d="M{f(IRIS_X - IRIS_R - 6)} {f(IRIS_Y - 22)}A{f(IRIS_R)} {f(IRIS_R)} 0 0 1 {f(IRIS_X + IRIS_R + 6)} {f(IRIS_Y - 22)}" '
    f'stroke="{INK}" stroke-width="28" opacity="0.72"/></g>'
)
out.append(f'<circle class="pupil" cx="{f(IRIS_X)}" cy="{f(IRIS_Y)}" r="{f(PUPIL_R)}" fill="{INK}"/>')
out.append("</g>")
out.append("</g>")

# 4. BLINKING LID SKIN (appears only during the 0.5s blink so closed eye shows solid engraved lid!)
folded = cubic(*between(0.0, lift=6.0))
out.append(f'<g visibility="hidden"><set attributeName="visibility" to="visible" begin="b.begin" dur="{BLINK_DUR}s"/>')
out.append(f'<path d="{opening}" fill="#4e100d">{blink(opening, shut)}</path>')
for i, k in enumerate((0.18, 0.36, 0.54, 0.72, 0.88)):
    w = 2.0 + 0.35 * i
    out.append(
        f'<path d="{folded}" stroke="{INK}" stroke-width="{f(w)}" stroke-linecap="round">'
        f'{blink(folded, cubic(*between(k)))}</path>'
    )
out.append("</g>")

# 5. HEAVY UPPER LID, LOWER LID & LASHES (morph cleanly during blink)
up_open = lid_shape(UP, 15.0, 1.0)
up_shut = lid_shape(LO, 10.0, 1.0)
out.append(f'<path d="{up_open}" fill="{INK}">{blink(up_open, up_shut)}</path>')
out.append(f'<path d="{lid_shape(LO, 5.5, -1.0)}" fill="{INK}"/>')

# Inner tear duct shadow
out.append(f'<path d="M{f(INNER[0]+2)} {f(INNER[1])}q-22 3 -34 15q19 -2 32 -8Z" fill="{INK}"/>')

# Upper lashes (drawn open + shut from identical random seeds for smooth SMIL morph)
draws = [(rnd.uniform(-0.006, 0.006), rnd.uniform(18, 34)) for _ in range(38)]


def upper_lashes(curve, is_shut: bool = False) -> str:
    parts = []
    for k, (jitter, length) in enumerate(draws):
        t = 0.08 + 0.86 * k / 37.0 + jitter
        x, y = bez(*curve, t)
        dx, dy = bez_d(*curve, t)
        L = math.hypot(dx, dy)
        dx, dy = dx / L, dy / L
        nx, ny = (-dy, dx) if is_shut else (dy, -dx)
        lean = (t - 0.45) * 1.25
        ax, ay = nx + dx * lean, ny + dy * lean
        m = math.hypot(ax, ay)
        ax, ay = ax / m, ay / m
        ln = length * (0.55 + 0.7 * math.sin(math.pi * min(1.0, t * 1.06)) ** 0.7) * (0.6 if is_shut else 1.0)
        ex, ey = x + ax * ln, y + ay * ln
        parts.append(f"M{f(x - dx*2.3)} {f(y - dy*2.3)}L{f(ex)} {f(ey)}L{f(x + dx*2.3)} {f(y + dy*2.3)}Z")
    return "".join(parts)


out.append(f'<path d="{upper_lashes(UP)}" fill="{INK}">{blink(upper_lashes(UP), upper_lashes(LO, is_shut=True))}</path>')

# Crisp dark vignette rim around the inside edge of the circular aperture
out.append(f'<circle cx="{f(CX)}" cy="{f(CY)}" r="{f(R_CORE - 3)}" stroke="{INK}" stroke-width="10" opacity="0.88"/>')
out.append("</g>")

out.append("</svg>")

svg_text = "\n".join(out) + "\n"
target = (
    Path(sys.argv[1])
    if len(sys.argv) > 1
    else Path(__file__).resolve().parent.parent / "anthropic-watch" / "assets" / "eye.svg"
)
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(svg_text, encoding="utf-8")

still_text = re.sub(
    r"<(?:animate|set)\b[^>]*/>",
    "",
    "\n".join(out[:STYLE_AT] + out[STYLE_AT + 1 :]) + "\n",
)
# Also remove hidden blink-only lid group from still version cleanly
still_text = re.sub(r'<g visibility="hidden">.*?</g>\n?', "", still_text, flags=re.S)
still = target.with_name(target.stem + "-still.svg")
still.write_text(still_text, encoding="utf-8")

print(f"{target.name}: {len(svg_text):,} bytes | {still.name}: {len(still_text):,} bytes")
