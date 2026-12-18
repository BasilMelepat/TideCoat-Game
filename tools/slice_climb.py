#!/usr/bin/env python3
"""Cut the 6-frame climb sheet (flat grey background) into a transparent sprite sheet.

usage: python3 -I tools/slice_climb.py <climb.png> client/public/hero-climb.png

Frames are scaled to the hero's size and packed into 216x336 cells. The corner each frame hangs from is
printed in cell coordinates for client/src/game/climb.ts.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

SCALE = 0.8  # source pixels to hero-menu pixels (head width matches the hero)
CELL = (216, 336)
PAD = 4
# Where consecutive frames meet: (x above y=400, x below y=400). The frames overlap, so the cut is stepped.
SPLITS = [(242, 200), (470, 420), (676, 640), (863, 863), (1094, 1094)]
# Ledge corner (x of the ledge face, y of its top) in each source frame.
CORNERS = [(185, 276), (395, 275), (618, 275), (757, 376), (947, 376), (1120, 382)]
MIN_COMPONENT = 6000
MAX_HOLE = 600


def cut_background(rgb):
    luma = rgb @ [0.299, 0.587, 0.114]
    saturation = (rgb.max(axis=2) - rgb.min(axis=2)) / (rgb.max(axis=2) + 1e-6)
    grey = ((saturation < 0.22) & (luma > 85) & (luma < 215)).astype(float)
    background = np.stack([ndimage.gaussian_filter(rgb[..., c] * grey, 35) for c in range(3)], axis=2)
    background /= ndimage.gaussian_filter(grey, 35)[..., None] + 1e-6
    foreground = (np.linalg.norm(rgb - background, axis=2) > 38) | (luma < 70)
    foreground = ndimage.binary_opening(foreground)
    labels, count = ndimage.label(foreground)
    sizes = ndimage.sum_labels(foreground, labels, range(1, count + 1))
    foreground = np.isin(labels, 1 + np.flatnonzero(sizes > MIN_COMPONENT))
    holes, count = ndimage.label(~foreground)
    small = ndimage.sum_labels(~foreground, holes, range(1, count + 1)) < MAX_HOLE
    foreground |= np.isin(holes, 1 + np.flatnonzero(small))
    return ndimage.gaussian_filter(ndimage.binary_erosion(foreground, iterations=2).astype(float), 0.8)


def frame_index(shape):
    ys, xs = np.mgrid[0 : shape[0], 0 : shape[1]]
    return sum((xs >= np.where(ys < 400, upper, lower)).astype(int) for upper, lower in SPLITS)


def main(source, target):
    rgb = np.array(Image.open(source).convert("RGB")).astype(float)
    alpha = cut_background(rgb)
    owner = frame_index(alpha.shape)
    sheet = Image.new("RGBA", (CELL[0] * len(CORNERS), CELL[1]))
    for number, (corner_x, corner_y) in enumerate(CORNERS):
        mask = (alpha > 0.08) & (owner == number)
        labels, count = ndimage.label(mask)
        sizes = ndimage.sum_labels(mask, labels, range(1, count + 1))
        mask = labels == 1 + int(np.argmax(sizes))
        rows, cols = np.nonzero(mask)
        box = (cols.min(), rows.min(), cols.max() + 1, rows.max() + 1)
        rgba = np.dstack([rgb, np.where(mask, alpha, 0) * 255]).astype(np.uint8)
        frame = Image.fromarray(rgba).crop(box)
        frame = frame.resize((round(frame.width * SCALE), round(frame.height * SCALE)), Image.LANCZOS)
        assert frame.width + PAD <= CELL[0] and frame.height + PAD <= CELL[1], f"frame {number} exceeds its cell {frame.size}"
        sheet.alpha_composite(frame, (number * CELL[0] + PAD, PAD))
        print(number, "anchor", round((corner_x - box[0]) * SCALE + PAD), round((corner_y - box[1]) * SCALE + PAD), "size", frame.size)
    sheet.save(target, optimize=True)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
