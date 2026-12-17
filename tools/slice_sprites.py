"""Usage: python3 slice_sprites.py <sheet.png> <client/public dir>

Expects a 5x4 sheet with a transparent background: idle, walk, run and jump rows.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

CELL_W, CELL_H, COLS, ROWS = 280, 240, 5, 4
BODY_HEIGHT, BASELINE = 210, 4

src, out = Path(sys.argv[1]), Path(sys.argv[2])
source = np.array(Image.open(src).convert("RGBA"))
rgb, alpha = source[:, :, :3], source[:, :, 3]
assert (alpha == 0).mean() > 0.3, "sheet must have a transparent background"
foreground = alpha > 40
blobs, _ = ndimage.label(foreground, structure=np.ones((3, 3)))
frames = [(i + 1, box) for i, box in enumerate(ndimage.find_objects(blobs)) if (blobs[box] == i + 1).sum() > 10_000]
assert len(frames) == COLS * ROWS, f"expected {COLS * ROWS} frames, found {len(frames)}"

by_y = sorted(frames, key=lambda f: f[1][0].start)
rows = [sorted(by_y[i:i + COLS], key=lambda f: f[1][1].start) for i in range(0, len(by_y), COLS)]
scale = BODY_HEIGHT / np.median([box[0].stop - box[0].start for _, box in rows[0]])

sheet = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS))
for row, items in enumerate(rows):
    for col, (label, box) in enumerate(items):
        mask = blobs[box] == label
        rgba = np.dstack([rgb[box], np.where(mask, alpha[box], 0).astype(np.uint8)])
        frame = Image.fromarray(rgba, "RGBA")
        size = (round(frame.width * scale), round(frame.height * scale))
        frame = frame.resize(size, Image.LANCZOS)
        head = np.nonzero(np.array(frame)[: int(size[1] * 0.3), :, 3] > 128)[1]
        anchor = (int(head.min()) + int(head.max())) // 2
        left, top = CELL_W // 2 - anchor, CELL_H - BASELINE - frame.height
        assert left >= 0 and top >= 0 and left + frame.width <= CELL_W, f"frame {row},{col} exceeds its cell"
        sheet.alpha_composite(frame, (col * CELL_W + left, row * CELL_H + top))

sheet.save(out / "hero-menu.png", optimize=True)
# Pre-filtered half size for the canvas, which would alias if it minified the large sheet itself.
sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS).save(out / "hero.png", optimize=True)

idle = sheet.crop((0, 0, CELL_W, CELL_H))
alpha = np.array(idle)[:, :, 3] > 128
top = int(np.nonzero(alpha)[0].min())
columns = np.nonzero(alpha[top:top + 80])[1]
side = int(columns.max() - columns.min()) + 8
left = int(columns.min()) - 4
portrait = idle.crop((left, top - 4, left + side, top - 4 + side))


def tile(size: int, coverage: float) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), "#16223f")
    face = portrait.resize((round(size * coverage),) * 2, Image.LANCZOS)
    canvas.alpha_composite(face, ((size - face.width) // 2, (size - face.height) // 2))
    return canvas


for size in (192, 512):
    tile(size, 0.78).save(out / f"icon-{size}.png", optimize=True)
tile(48, 1.0).save(out / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
