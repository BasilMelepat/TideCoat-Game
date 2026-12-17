"""Usage: python3 slice_sprites.py <sheet.jpg> <client/public dir>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

CELL_W, CELL_H, COLS = 80, 120, 5

src, out = Path(sys.argv[1]), Path(sys.argv[2])
rgb = np.array(Image.open(src).convert("RGB"))
light = rgb.min(axis=2) > 232
labels, _ = ndimage.label(light)
border = set(labels[0]) | set(labels[-1]) | set(labels[:, 0]) | set(labels[:, -1])
border.discard(0)
foreground = ~np.isin(labels, list(border))
blobs, _ = ndimage.label(foreground, structure=np.ones((3, 3)))
frames = [(i + 1, s) for i, s in enumerate(ndimage.find_objects(blobs)) if (blobs[s] == i + 1).sum() > 1000]
assert len(frames) == 20, f"expected 20 frames, found {len(frames)}"

by_y = sorted(frames, key=lambda f: f[1][0].start)
rows = [sorted(by_y[i:i + COLS], key=lambda f: f[1][1].start) for i in range(0, 20, COLS)]

sheet = Image.new("RGBA", (CELL_W * COLS, CELL_H * 4))
for row, items in enumerate(rows):
    for col, (label, box) in enumerate(items):
        # Erode 1px to strip the white JPEG fringe.
        mask = ndimage.binary_erosion(blobs[box] == label)
        rgba = np.dstack([rgb[box], (mask * 255).astype(np.uint8)])
        head = np.nonzero(mask[: int(mask.shape[0] * 0.4)])[1]
        anchor = (int(head.min()) + int(head.max())) // 2
        frame = Image.fromarray(rgba, "RGBA")
        sheet.alpha_composite(frame, (col * CELL_W + CELL_W // 2 - anchor, row * CELL_H + CELL_H - 2 - frame.height))
sheet.save(out / "hero.png", optimize=True)

favicon = Image.new("RGBA", (51, 51), "#16223f")
favicon.alpha_composite(sheet.crop((15, 14, 66, 65)))
favicon.resize((48, 48), Image.LANCZOS).save(out / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

portrait = sheet.crop((14, 12, 66, 64))
for size in (192, 512):
    icon = Image.new("RGBA", (size, size), "#16223f")
    face = portrait.resize((int(size * 0.78),) * 2, Image.LANCZOS)
    icon.alpha_composite(face, ((size - face.width) // 2, (size - face.height) // 2))
    icon.save(out / f"icon-{size}.png", optimize=True)
