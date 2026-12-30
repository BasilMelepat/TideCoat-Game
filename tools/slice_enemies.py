#!/usr/bin/env python3
"""Cut the 6x6 enemy sheet (white background, labelled) into a transparent atlas.

usage: python3 -I tools/slice_enemies.py <sheet.jpg> client/public/enemies.webp

Rows: slime, goblin, skeleton, orc, ghost, demon. Columns: idle, walk 1, walk 2, attack, hurt, die.
Every frame keeps its position relative to the row's feet line, so bobbing and floating survive.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

# Source row bands (y) and per-row column bands (x) measured from the sheet.
ROWS = ((61, 126), (154, 265), (289, 394), (415, 522), (549, 636), (661, 772))
COLUMNS = (
    ((164, 264), (324, 438), (486, 596), (646, 800), (840, 950), (990, 1131)),
    ((159, 281), (322, 443), (481, 604), (645, 802), (836, 968), (982, 1154)),
    ((168, 276), (330, 436), (481, 591), (642, 795), (841, 960), (981, 1147)),
    ((142, 291), (309, 450), (457, 597), (624, 806), (833, 977), (984, 1152)),
    ((156, 247), (304, 403), (471, 555), (617, 816), (842, 964), (987, 1117)),
    ((117, 263), (287, 427), (450, 579), (612, 817), (826, 964), (974, 1152)),
)
CELL = (208, 128)
WHITE = 232
PAD = 6
MIN_ENCLOSED = 12
MAX_ENCLOSED = 4000


def remove_white(rgb):
    near_white = rgb.min(axis=2) > WHITE
    labels, _ = ndimage.label(near_white)
    outside = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    background = np.isin(labels, outside[outside > 0])
    # One pixel of pale JPEG fringe goes with the background.
    fringe = ndimage.binary_dilation(background) & (rgb.min(axis=2) > 205)
    return ~(background | fringe), labels, near_white


def main(source, target):
    rgb = np.array(Image.open(source).convert("RGB"))
    keep, labels, near_white = remove_white(rgb)
    # White left between the legs and the ground shadow under the feet is not part of the art.
    for row, (top, bottom) in enumerate(ROWS):
        for left, right in COLUMNS[row]:
            window = (slice(top - PAD, bottom + PAD), slice(left - PAD, right + PAD))
            rows_with_art = np.nonzero(keep[window].any(axis=1))[0]
            floor_zone = top - PAD + rows_with_art.min() + 0.6 * (rows_with_art.max() - rows_with_art.min())
            for label in np.unique(labels[window][near_white[window]]):
                ys, xs = np.nonzero(labels == label)
                if len(ys) >= MIN_ENCLOSED and ys.mean() >= floor_zone and len(ys) < MAX_ENCLOSED:
                    keep[ys, xs] = False
    rgba = Image.fromarray(np.dstack([rgb, keep * 255]).astype(np.uint8))
    atlas = Image.new("RGBA", (CELL[0] * 6, CELL[1] * 6))
    for row, (top, bottom) in enumerate(ROWS):
        for column, (left, right) in enumerate(COLUMNS[row]):
            art = rgba.crop((left - PAD, top - PAD, right + PAD, bottom + PAD))
            box = art.getbbox()
            assert box, f"empty frame {row},{column}"
            assert (box[2] - box[0]) <= CELL[0] and (art.height <= CELL[1]), f"frame {row},{column} too large {art.size}"
            atlas.alpha_composite(art.crop(box), (column * CELL[0] + (CELL[0] - (box[2] - box[0])) // 2, row * CELL[1] + CELL[1] - (art.height - PAD - box[1])))
    atlas.save(target, quality=95, method=6)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
