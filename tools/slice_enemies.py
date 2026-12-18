#!/usr/bin/env python3
"""Cut the 5x4 slime sheet (flat grey background) into a transparent atlas.

usage: python3 -I tools/slice_enemies.py <sheet.jpg> client/public/enemies.webp
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

COLUMNS = (0, 150, 298, 442, 590, 736)
ROWS = (60, 190, 340, 490, 662)
CELL = (144, 96)
TOLERANCE = 14


def main(source, target):
    sheet = np.array(Image.open(source).convert("RGB")).astype(int)
    backdrop = np.abs(sheet - sheet[0, 0]).max(axis=2) <= TOLERANCE
    labels, _ = ndimage.label(backdrop)
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    alpha = np.where(np.isin(labels, edge[edge > 0]), 0, 255)
    rgba = Image.fromarray(np.dstack([sheet, alpha]).astype(np.uint8))

    atlas = Image.new("RGBA", (CELL[0] * 5, CELL[1] * 4))
    for row in range(4):
        for column in range(5):
            art = rgba.crop((COLUMNS[column], ROWS[row], COLUMNS[column + 1], ROWS[row + 1]))
            art = art.crop(art.getbbox())
            if art.width > CELL[0] or art.height > CELL[1]:
                raise ValueError(f"slime {row},{column} is larger than the cell: {art.size}")
            atlas.paste(art, (column * CELL[0] + (CELL[0] - art.width) // 2, (row + 1) * CELL[1] - art.height))
    atlas.save(target, lossless=True)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
