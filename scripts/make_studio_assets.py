#!/usr/bin/env python3
"""Make the pictures for lovespark.love/studio/ from their sources. Re-run after a source changes.

    python3 scripts/make_studio_assets.py logo|prints|shelf|work|og|all

  logo    studio/logo.webp: the glossy pink "LoveSpark" lettering keyed out of the store banner (no white sticker
          outline), on true transparency, 640 px wide.
  prints  studio/prints/booth.webp (the sakura from the free Pastel Wagara sample, finished as a scarf) and
          studio/prints/undyed.webp (pearl silk). Roblox's print is assets/silk/03.webp, referenced, not copied.
  shelf   studio/shelf/*.webp: the furniture renders from scripts/render_studio_shelf.py (put in STUDIO_REF/shelf),
          cut-outs of our own listing pictures and pack textures, the Boutique picture and the headscarf thumbnail.
  work    studio/work/*.webp, the 72 px squares (144 px files) for "More from the studio".
  og      studio/og.jpg, 1200 x 630: the sakura still and the logo on white. Needs the stills
          (scripts/check_studio.py --stills writes them).

Sources live outside this repo, under ~/Projects/Japanese learning/concepts/store/ (the BOOTH shop's working
folder) and the scratch folder given by STUDIO_REF (live covers and Roblox thumbnails saved from the stores).
Needs Pillow, numpy and scipy.
"""
import io, os, sys, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "studio"
STORE = Path.home() / "Projects" / "Japanese learning" / "concepts" / "store"
LIST = STORE / "listings"
REF = Path(os.environ.get("STUDIO_REF", "."))
FONT = ROOT / "studio" / "fonts" / "GowunDodum-400-latin.woff2"


def save_webp(im, path, q=84, **kw):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=q, method=6, **kw)
    print(f"wrote {path.relative_to(ROOT)} {im.size[0]}x{im.size[1]} {path.stat().st_size // 1024} KB")


# ---------------------------------------------------------------- logo
def logo():
    """Key the pink lettering out of the banner. The lettering is saturated pink (green channel ~70-150) on a white
    sticker outline (green ~246), so 'pinkness' from the green channel finds the letter edge at sub-pixel accuracy.
    Gloss highlights inside the strokes are near white too: a small closing and a fill of small holes keep them as
    part of the letter. The mask is built at 4x and box-filtered down, so the edge is smooth at any zoom."""
    src = Image.open(STORE / "banner" / "out" / "banner_3000.png").convert("RGB")
    box = (520, 250, 1940, 740)
    im = src.crop(box)
    up = 4
    big = im.resize((im.width * up, im.height * up), Image.BICUBIC)
    a = np.asarray(big).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # pink: red high, green low. White outline: all high. Sky: blue above red.
    def pinkness(r, g, b):  # the letters are a blue-leaning pink (255,130,246); the outline and sky are not
        return np.clip((246 - g) / (246 - 110), 0, 1) * (r > 200) * (r >= b - 4)
    # gloss highlights are pure white lines inside the strokes, the same white as the sticker outline. They are thin
    # (a few px) where the outline is 30 px wide, so white that an opening of radius 3 removes is part of a letter.
    s1 = np.asarray(im).astype(np.float32)
    hard1 = pinkness(*np.moveaxis(s1, -1, 0)) > 0.15
    sky1 = (s1[..., 2] - s1[..., 0] > 12) & (s1[..., 1] < 235)
    white1 = ~hard1 & ~sky1
    disk = lambda k: (np.add.outer(np.arange(-k, k + 1) ** 2, np.arange(-k, k + 1) ** 2) <= k * k)
    thin1 = white1 & ~ndi.binary_opening(white1, structure=disk(3))
    # wider gloss bands run along a stroke's edge with a thin pink rim outside them: a closing of radius 6 bridges
    # them (it also softens a concave corner by about 2 px in the 640 px logo, which does not show)
    thin1 |= ndi.binary_closing(hard1, structure=disk(6)) & ~hard1
    thin1 &= ndi.binary_dilation(hard1, structure=disk(2))          # only white that sits against a stroke
    thin = np.asarray(Image.fromarray(thin1.astype(np.uint8) * 255).resize(big.size, Image.NEAREST)) > 127
    hard = (pinkness(r, g, b) > 0.15) | thin
    hard = ndi.binary_closing(hard, structure=disk(3))
    holes = ndi.binary_fill_holes(hard) & ~hard
    lab, n = ndi.label(holes)
    sizes = ndi.sum(holes, lab, range(1, n + 1))
    hard |= np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s < (12 * up) ** 2])
    lab, n = ndi.label(hard)
    sizes = ndi.sum(hard, lab, range(1, n + 1))
    hard = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > (25 * up) ** 2])
    # colour: pixels within ~1.5 source px of the edge are blends with the white outline; take the colour of the
    # nearest pixel further in, so no pale fringe survives
    inner = ndi.binary_erosion(hard, iterations=int(1.5 * up))
    _, (iy, ix) = ndi.distance_transform_edt(~inner, return_indices=True)
    rgb = a[iy, ix]
    ys, xs = np.nonzero(hard)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    pad = 8 * up
    y0 = max(0, y0 - pad)                          # no pad on the left: the L's ink is the page's left edge
    y1, x1 = min(hard.shape[0], y1 + pad), min(hard.shape[1], x1 + pad)
    alpha = hard[y0:y1, x0:x1].astype(np.float32)
    rgb = rgb[y0:y1, x0:x1]
    W = 640
    H = round(W * alpha.shape[0] / alpha.shape[1])
    # premultiplied downsample so colour and coverage stay paired
    pre = np.dstack([rgb * alpha[..., None], alpha * 255]).astype(np.float32)
    chans = [Image.fromarray(pre[..., i]).resize((W, H), Image.BOX) for i in range(4)]
    A = np.asarray(chans[3]).astype(np.float32)
    C = np.dstack([np.asarray(c).astype(np.float32) for c in chans[:3]])
    C = np.where(A[..., None] > 0, C * 255 / np.maximum(A[..., None], 1e-3), 0)
    out = np.dstack([np.clip(C, 0, 255), np.clip(A, 0, 255)]).round().astype(np.uint8)
    img = Image.fromarray(out, "RGBA")
    save_webp(img, OUT / "logo.webp", lossless=True)
    return img


# ---------------------------------------------------------------- prints
def sakura_tile():
    z = next((LIST / "pastel-wagara-free").glob("*.zip"))
    with zipfile.ZipFile(z) as f:
        name = next(n for n in f.namelist() if n.endswith("textures/01_sakura.png"))
        return Image.open(io.BytesIO(f.read(name))).convert("RGB")


def hem(im, hem_rgb, line_rgb, hem_w=17, line_at=36, line_w=2, shade=True):
    """A rolled hem: a deeper band at the edge, rounded with a little light and shade, and a thin inner line."""
    S = im.width
    a = np.asarray(im).astype(np.float32)
    yy, xx = np.mgrid[0:S, 0:S]
    d = np.minimum(np.minimum(xx, yy), np.minimum(S - 1 - xx, S - 1 - yy)).astype(np.float32)
    band = np.clip(hem_w + 0.5 - d, 0, 1)[..., None]
    roll = np.clip(d / hem_w, 0, 1)
    light = (1 - 0.16 * (1 - np.sin(np.pi * roll).clip(0, 1) ** 0.6)) if shade else 1
    h = np.array(hem_rgb, np.float32) * (light[..., None] if shade else 1)
    a = a * (1 - band) + h * band
    ln = np.clip(line_w / 2 + 0.5 - np.abs(d - line_at), 0, 1)[..., None]
    a = a * (1 - ln) + np.array(line_rgb, np.float32) * ln
    # the turned edge throws a faint shadow on the field
    sh = np.clip(1 - (d - hem_w) / 6, 0, 1) * (d >= hem_w)
    a *= (1 - 0.06 * sh)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).round().astype(np.uint8))


def signature(im, rgb, width=96, inset=52):
    """A tiny 'LoveSpark' in the bottom right corner, in one ink: the logo's own letter shapes, tinted."""
    lg = Image.open(OUT / "logo.webp").convert("RGBA")
    lg = lg.resize((width, round(width * lg.height / lg.width)), Image.LANCZOS)
    ink = Image.new("RGBA", lg.size, rgb + (255,))
    ink.putalpha(lg.getchannel("A").point(lambda v: v * 0.9))
    im = im.convert("RGBA")
    im.alpha_composite(ink, (im.width - inset - lg.width, im.height - inset - lg.height))
    return im.convert("RGB")


def prints():
    S = 1024
    tile = sakura_tile()                                         # 2048 px seamless
    T = 700                                                     # the tile at 700 px: about 1.5 repeats across
    t = tile.resize((T, T), Image.LANCZOS)
    field = Image.new("RGB", (S, S))
    off = (-180, -90)
    for y in range(off[1], S, T):
        for x in range(off[0], S, T):
            field.paste(t, (x, y))
    pink = field.getpixel((S // 2, 8))
    print("sakura ground", pink)
    booth = hem(field, hem_rgb=(222, 112, 158), line_rgb=(231, 150, 186), hem_w=16, line_at=34, line_w=2)
    booth = signature(booth, (214, 104, 152))
    save_webp(booth, OUT / "prints" / "booth.webp", q=86)

    # undyed: pearl white, faintly warm, a fine plain weave and a soft cloud so it reads as silk on the pale room
    rng = np.random.default_rng(7)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    weave = 0.5 + 0.5 * np.sin(xx * np.pi / 1.5) * np.sin(yy * np.pi / 1.5)
    slub = ndi.gaussian_filter(rng.standard_normal((S, S)).astype(np.float32), (0.6, 9))
    slub /= np.abs(slub).max()
    cloud = ndi.gaussian_filter(rng.standard_normal((S, S)).astype(np.float32), 60)
    cloud /= np.abs(cloud).max()
    base = np.array((247, 241, 238), np.float32)
    v = 1 + 0.012 * (weave - 0.5) + 0.010 * slub + 0.012 * cloud
    a = base * v[..., None]
    undyed = hem(Image.fromarray(np.clip(a, 0, 255).round().astype(np.uint8)),
                 hem_rgb=(236, 227, 224), line_rgb=(233, 224, 221), hem_w=15, line_at=30, line_w=1)
    save_webp(undyed, OUT / "prints" / "undyed.webp", q=88)


# ---------------------------------------------------------------- shelf
def fit(im, w, h, cx=0.5, cy=0.5):
    """Cover-crop to w x h around the point (cx, cy) given as fractions of the source."""
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = min(max(0, round(im.width * cx - w / 2)), im.width - w)
    y = min(max(0, round(im.height * cy - h / 2)), im.height - h)
    return im.crop((x, y, x + w, y + h))


def resize_rgba(im, size):
    """Resize with premultiplied alpha, so no colour from the transparent area bleeds into the edge."""
    return im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def cut_out(path, bg, box=None, soft=34.0):
    """Lift an object off a flat studio background: the background is the flat colour that reaches the border; a
    pixel near the object's edge is a blend of object and background, so it gets alpha from how far it is from the
    background colour and its own colour un-mixed from it (no pale fringe on any page colour)."""
    im = Image.open(path).convert("RGB")
    if box:
        im = im.crop(box)
    a = np.asarray(im).astype(np.float32)
    bg = np.array(bg, np.float32)
    d = np.abs(a - bg).max(-1)
    # the backdrop, with the render's faint shadow glow on it: near-backdrop colour reaching the border, plus any
    # large enclosed pocket of it (the inside of a bangle). Stones inside the gold are small, so they stay.
    flat = d < 20
    lab, n = ndi.label(flat)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sizes = ndi.sum(flat, lab, range(1, n + 1))
    out = np.isin(lab, list(border) + [i + 1 for i, z in enumerate(sizes) if z > 2500])
    edge = ndi.binary_dilation(out, iterations=3) & ~out
    alpha = np.where(out, 0.0, 1.0)
    alpha = np.where(edge, np.clip(d / soft, 0, 1), alpha)
    rgb = np.where(alpha[..., None] > 0, (a - (1 - alpha[..., None]) * bg) / np.maximum(alpha[..., None], 1e-3), 0)
    # an un-mixed edge pixel may still overshoot: never let it be lighter than the object just inside it
    inner = ~out & ~edge
    _, (iy, ix) = ndi.distance_transform_edt(~inner, return_indices=True)
    rgb = np.where(edge[..., None], np.minimum(rgb, a[iy, ix] + 6), rgb)
    o = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).round().astype(np.uint8)
    im = Image.fromarray(o, "RGBA")
    return im.crop(im.getchannel("A").getbbox())


def seal(im, band=3):
    """A cutout's outermost pixels are fully clear: alpha eases to 0 over the last few rows and columns, which hold
    only the faint tail of a shadow, so nothing on the page ends in a hard line."""
    a = np.asarray(im).astype(np.float32)
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    e = np.clip(np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) / band, 0, 1)
    a[..., 3] *= e * e * (3 - 2 * e)
    return Image.fromarray(a.round().astype(np.uint8), "RGBA")


def contact_shadow(size, box, strength=60, blur=10):
    """A soft oval shadow under an object standing on the floor: box = (x0, y0, x1, y1) of the oval."""
    sh = Image.new("L", size, 0)
    ImageDraw.Draw(sh).ellipse(box, fill=strength)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    out = Image.new("RGBA", size, (60, 30, 50, 0))
    out.putalpha(sh)
    return out


def swatch_fan(tiles, size=560, sq=250, angles=(-14, 0, 14), radius=6):
    """Three squares of cloth fanned from one corner point, radius 6 at the size they are shown (x2 here)."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    S = sq
    floor = size - 40
    canvas.alpha_composite(contact_shadow((size, size), (size * .5 - S * .78, floor - 14, size * .5 + S * .78, floor + 16), 46, 12))
    for t, ang in zip(tiles, angles):
        sw = t.convert("RGB").resize((S, S), Image.LANCZOS).convert("RGBA")
        m = Image.new("L", (S * 4, S * 4), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, S * 4 - 1, S * 4 - 1), radius * 2 * 4, fill=255)
        sw.putalpha(m.resize((S, S), Image.LANCZOS))
        # a soft lift shadow under each square so the stack reads as three pieces of cloth
        pad = 40
        L = Image.new("RGBA", (S + pad * 2, S + pad * 2), (0, 0, 0, 0))
        shadow = Image.new("RGBA", (S, S), (70, 30, 55, 255)); shadow.putalpha(sw.getchannel("A").point(lambda v: v * .22))
        L.alpha_composite(shadow, (pad, pad + 6)); L = L.filter(ImageFilter.GaussianBlur(8))
        L.alpha_composite(sw, (pad, pad))
        R = L.rotate(-ang, resample=Image.BICUBIC, expand=True, center=(pad + S / 2, pad + S))
        x = round(size / 2 - R.width / 2 + ang * 5.5)
        y = round(floor - R.height + pad * .2 + abs(ang) * .6)
        canvas.alpha_composite(R, (x, y))
    return canvas


def shelf():
    """The objects on the shop shelf, each standing on the page with no box (transparent WebP)."""
    P = OUT / "shelf"
    # row 1: our furniture, rendered by scripts/render_studio_shelf.py at one scale and one angle, so their sizes are
    # true to each other and every floor sits the same distance above the bottom of its picture
    R = REF / "shelf"
    names = {"cafe_chair": "seoul-cafe", "rio_rattan_chair": "rio-beach", "edo_byobu": "edo-tatami", "kr_plant": "kr-oneroom"}
    PPM_SHELF = 520
    k = 0.72                                                        # 520 px per metre -> 374: the byobu at 560 px
    sizes = {}
    for src, out in names.items():
        full = np.asarray(Image.open(R / f"{src}.png").convert("RGBA")).astype(np.float32) / 255
        obj = np.asarray(Image.open(R / f"{src}_obj.png").convert("RGBA")).astype(np.float32) / 255
        oa = obj[..., 3]
        # the shadow is what the floor adds; keep the contact shadow and drop the sky's faint wash across the frame
        sh = np.clip((full[..., 3] - oa) / np.maximum(1 - oa, 1e-3), 0, 1)
        dist = ndi.distance_transform_edt(oa < .5)
        sh = np.clip((sh - .03) / .97, 0, 1) * np.exp(-(dist / (0.11 * PPM_SHELF)) ** 2)
        # and fade it smoothly to nothing before the frame's edges, so no shadow ends in a hard line
        H_, W_ = sh.shape
        yy, xx = np.mgrid[0:H_, 0:W_]
        e = np.minimum(np.minimum(xx, W_ - 1 - xx), np.minimum(yy, H_ - 1 - yy)) / 30.0
        sh *= np.clip(e, 0, 1) ** 2 * (3 - 2 * np.clip(e, 0, 1))
        a = oa + sh * (1 - oa)
        rgb = np.where(a[..., None] > 0, full[..., :3] * oa[..., None] / np.maximum(a[..., None], 1e-4), 0)
        im = Image.fromarray(np.dstack([rgb, a]).__mul__(255).round().clip(0, 255).astype(np.uint8), "RGBA")
        A = np.asarray(im.getchannel("A"))
        cols = np.nonzero(A.max(0) > 1)[0]; rows = np.nonzero(A.max(1) > 1)[0]
        im = im.crop((cols[0] - 6, rows[0] - 6, cols[-1] + 7, im.height))   # keep the bottom: it carries the shared floor
        im = resize_rgba(im, (round(im.width * k), round(im.height * k)))
        save_webp(seal(im), P / f"{out}.webp", q=86)
        sizes[out] = im.size
    print("floor row sizes", sizes)
    # row 2: four small goods, each on a 560 x 560 square with its floor 40 px above the bottom
    G = 560
    floor = G - 40
    top = lambda im: im.crop((0, 110, G, G))                       # 560 x 450: the goods are wider than tall
    # Emerald Clover: the bangle and the ring from our BOOTH listing's plain pictures, cut off the backdrop
    bg = (244, 245, 239)
    bangle = cut_out(REF / "clover-bangle.jpg", bg, (20, 270, 604, 704))     # left of the back-view panel
    ring = cut_out(REF / "clover-ring.jpg", bg, (80, 260, 604, 712))
    c = Image.new("RGBA", (G, G), (0, 0, 0, 0))
    bw = 420; bangle = resize_rgba(bangle, (bw, round(bangle.height * bw / bangle.width)))
    rw = 220; ring = resize_rgba(ring, (rw, round(ring.height * rw / ring.width)))
    c.alpha_composite(contact_shadow((G, G), (30, floor - 20, 530, floor + 14), 42, 14))
    c.alpha_composite(bangle, (8, floor - bangle.height - 26))
    c.alpha_composite(ring, (G - rw - 8, floor - ring.height + 2))
    save_webp(seal(top(c)), P / "emerald-clover.webp", q=86)
    # Sweets Eyes: six single irises, stacked like sweets in a box: three, then two, then one
    E = STORE / "eyes-neon-final" / "sweets" / "iris_no_highlight"
    pick = ["02_caramel_flan", "04_cinnamon_swirl", "06_macaron_layers", "07_waffle_honey", "08_citrus_slice", "09_mint_choco"]
    irises = []
    for n in pick:
        im = Image.open(E / f"{n}.png").convert("RGBA")
        half = im.crop((0, 0, im.width // 2, im.height))
        irises.append(half.crop(half.getchannel("A").getbbox()))
    ih, iw = irises[0].height, irises[0].width
    D = min(150, int(392 / (ih / iw * (1 + 2 * .86))))             # three rows high, clear of the 110 px trim
    c = Image.new("RGBA", (G, G), (0, 0, 0, 0))
    c.alpha_composite(contact_shadow((G, G), (G / 2 - 230, floor - 16, G / 2 + 230, floor + 14), 50, 12))
    spots = [(-1, 0), (0, 0), (1, 0), (-.5, 1), (.5, 1), (0, 2)]
    order = [3, 0, 5, 1, 4, 2]
    for (i, j), n in zip(spots, order):
        ir = resize_rgba(irises[n], (D, round(irises[n].height * D / irises[n].width)))
        x = round(G / 2 + i * (D + 6) - D / 2)
        y = round(floor - ir.height - j * (ir.height * .86))
        s = contact_shadow((ir.width + 40, ir.height + 40), (20, ir.height + 8, ir.width + 20, ir.height + 26), 70, 6)
        c.alpha_composite(s, (x - 20, y - 20))
        c.alpha_composite(ir, (x, y))
    save_webp(seal(top(c)), P / "sweets-eyes.webp", q=86)
    # Pastel Wagara and Edo Aizome: a small fan of three squares from each pack
    def tiles(zip_glob, names, crop=1024):
        z = next(LIST.glob(zip_glob))
        with zipfile.ZipFile(z) as f:
            out = []
            for nm in names:
                n = next(x for x in f.namelist() if x.endswith(nm))
                im = Image.open(io.BytesIO(f.read(n))).convert("RGB")
                out.append(im.crop((0, 0, crop, crop)))
            return out
    save_webp(seal(top(swatch_fan(tiles("pastel-wagara/LoveSpark_PastelWagara_v1.zip", ["03_asanoha.png", "04_seigaiha.png", "01_sakura.png"])))), P / "pastel-wagara.webp", q=86)
    save_webp(seal(top(swatch_fan(tiles("edo-aizome/LoveSpark_EdoAizome_v1.zip", ["11_tategasuri.png", "02_kanoko_shibori.png", "06_sekka.png"], 1200)))), P / "edo-aizome.webp", q=80)
    # the LoveSpark Boutique on Roblox, and the Jardin de Nuit headscarf (its 420 px thumbnail is transparent)
    shop = Image.open(REF / "thumbnail-2-runway.jpg").convert("RGB")
    save_webp(shop.resize((1440, 810), Image.LANCZOS), P / "boutique.webp", q=74)
    scarf = Image.open(REF / "r130754908405150.png").convert("RGBA")
    x0, y0, x1, y1 = scarf.getchannel("A").getbbox()
    scarf = scarf.crop((x0 - 3, y0 - 3, x1 + 3, y1 + 3))           # a clear border: nothing cut by the edge
    save_webp(seal(scarf), P / "jardin-de-nuit.webp", q=88)


# ---------------------------------------------------------------- work
def work():
    W = OUT / "work"
    sq = lambda im, cx=.5, cy=.5: fit(im.convert("RGB"), 144, 144, cx, cy)
    save_webp(sq(Image.open(ROOT / "assets" / "silk" / "04-tile.webp")), W / "fabric-lab.webp")
    save_webp(sq(Image.open(ROOT / "images" / "gallery" / "walking-atlas" / "hellas-olympus-768.webp"), .5), W / "walking-atlas.webp")
    save_webp(sq(Image.open(ROOT / "images" / "gallery" / "steezy-skate" / "preview.jpg"), .3, .5), W / "steezy-skate.webp")
    save_webp(sq(Image.open(ROOT / "assets" / "glyph-ink-basalt.webp").crop((96, 96, 224, 224))), W / "glyph-grid.webp")
    save_webp(sq(Image.open(ROOT / "3d-agentic-studio" / "media" / "prints" / "bleach-9760-600.webp"), .5, .5), W / "3d-agentic-studio.webp")
    save_webp(sq(Image.open(ROOT / "bvby-ash" / "img" / "ash-pfp.webp"), .5, .4), W / "bvby-ash.webp")
    # browser extensions: four of our own extension icons on one square (a single brain icon said too little)
    X = Path.home() / "Claude x LoveSpark" / "Extensions"
    icons = ["neurodivergent/anti-brainrot", "neurodivergent/lovespark-breathe", "neurodivergent/lovespark-tab-garden",
             "productivity/lovespark-youtube-ad-comfort-mode"]
    sq4 = Image.new("RGBA", (144, 144), (255, 240, 247, 255))
    for i, ic in enumerate(icons):
        im = resize_rgba(Image.open(X / ic / "icons" / "icon128.png").convert("RGBA"), (60, 60))
        sq4.alpha_composite(im, (10 + (i % 2) * 64, 10 + (i // 2) * 64))
    save_webp(sq4.convert("RGB"), W / "extensions.webp")
    for name in ("robotics-atelier",):
        src = REF / f"work-{name}.png"
        if src.exists():
            save_webp(sq(Image.open(src)), W / f"{name}.webp")
        else:
            print(f"missing {src} (a screenshot made by hand for this square)")


# ---------------------------------------------------------------- og
def og():
    still = Image.open(OUT / "prints" / "booth-still.webp").convert("RGBA")
    lg = Image.open(OUT / "logo.webp").convert("RGBA")
    im = Image.new("RGBA", (1200, 630), (255, 253, 254, 255))
    s = 600 / still.height
    st = still.resize((round(still.width * s), 600), Image.LANCZOS)
    im.alpha_composite(st, (1200 - st.width - 40, 15))
    l = lg.resize((460, round(460 * lg.height / lg.width)), Image.LANCZOS)
    im.alpha_composite(l, (80, (630 - l.height) // 2))
    p = OUT / "og.jpg"
    im.convert("RGB").save(p, "JPEG", quality=86, optimize=True, progressive=True)
    print(f"wrote {p.relative_to(ROOT)} {p.stat().st_size // 1024} KB")


if __name__ == "__main__":
    jobs = {"logo": logo, "prints": prints, "shelf": shelf, "work": work, "og": og}
    want = sys.argv[1:] or ["all"]
    for j in (list(jobs) if want == ["all"] else want):
        jobs[j]()
