"""Bake the Sparky Reads scroll (a Glyph Grid Studio render: ink on a 0.87-luminance ground) to an alpha mask.

reads/ used to tint the mp4 with an SVG filter on a visible <video>; Safari and Firefox hand such videos to the OS
video layer and paint an opaque box (BUGS_AND_ITERATIONS, 2026-12-12). The mask carries the ink as alpha only and
the page colours it with CSS (background-color + mask-image), so every theme and browser gets the same clean mark.

    python3 scripts/make_reads_scroll_mask.py SOURCE.mp4
writes reads/reads-scroll-mask.webp (moving) and reads/reads-scroll-mask-still.webp (first frame, reduced motion).
Needs ffmpeg and Pillow. The source render is in git history: reads/reads-scroll.mp4 at 998906d.
"""
import subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "reads"
W, FPS = 320, 8.5
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vf", f"fps={FPS},scale={W}:-2:flags=area,format=gray",
                    f"{tmp}/%03d.png"], check=True)
    frames = []
    for f in sorted(Path(tmp).glob("*.png")):
        # alpha = 6 x (0.865 - luminance), the same gate the SVG filter used; 5 bits are enough for a mask
        a = Image.open(f).convert("L").point(lambda v: round(max(0, min(1, 6 * (0.865 - v / 255))) * 31) * 255 // 31)
        im = Image.new("RGBA", a.size, (0, 0, 0, 0)); im.putalpha(a); frames.append(im)
frames[0].save(OUT / "reads-scroll-mask-still.webp", lossless=True, method=6)
frames[0].save(OUT / "reads-scroll-mask.webp", save_all=True, append_images=frames[1:], duration=round(1000 / FPS), loop=0,
               quality=40, alpha_quality=30, method=6, minimize_size=True)
for n in ("reads-scroll-mask.webp", "reads-scroll-mask-still.webp"):
    print(n, (OUT / n).stat().st_size, "bytes", Image.open(OUT / n).size, len(frames), "frames")
