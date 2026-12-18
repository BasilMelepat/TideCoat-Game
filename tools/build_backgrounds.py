#!/usr/bin/env python3
"""Turn the three level mockups into backdrop, ground and ledge textures.

usage: python3 -I tools/build_backgrounds.py <harbor> <rooftops> <clocktower> client/public/bg
"""
import sys
from pathlib import Path

import cv2
import numpy as np

# Source-pixel coordinates. `erase` boxes are the sprites and platforms painted into each mockup.
LEVELS = [
    {  # Lantern Harbor
        "x": (0, 1584), "ground_y": 502, "ground_x": (560, 1010), "ledge": (645, 370, 792, 385),
        "erase": [(108, 412, 298, 520), (500, 458, 568, 510), (766, 416, 832, 510), (882, 418, 918, 458),
                  (1024, 396, 1154, 510), (634, 328, 800, 502), (1306, 326, 1470, 502)],
    },
    {  # Slate Rooftops
        "x": (104, 1478), "ground_y": 546, "ground_x": (300, 860), "ledge": (657, 413, 792, 432),
        "erase": [(146, 516, 250, 550), (498, 496, 564, 550), (772, 456, 830, 550), (890, 456, 924, 498),
                  (1036, 432, 1168, 550), (648, 364, 800, 438), (1334, 364, 1480, 438)],
    },
    {  # Tide Clocktower
        "x": (0, 1584), "ground_y": 530, "ground_x": (180, 700), "ledge": (637, 394, 795, 411),
        "patch": [((84, 420, 252, 532), (186, 0)), ((0, 420, 96, 532), (0, -108))],
        "erase": [(488, 484, 556, 532), (764, 440, 826, 532), (884, 444, 922, 486),
                  (1034, 418, 1168, 532), (658, 353, 776, 394), (632, 393, 798, 450), (657, 450, 672, 468), (742, 450, 756, 498),
                  (1358, 353, 1476, 394), (1332, 393, 1500, 450), (1358, 450, 1372, 468), (1443, 450, 1457, 498)],
    },
]
HUD_BOTTOM = 94  # everything above holds the painted HUD
FADE = 40
GROUND_SIZE = (1024, 256)
LEDGE_SIZE = (128, 32)


def clean(image, boxes):
    keep = np.full(image.shape[:2], 255, np.uint8)
    for left, top, right, bottom in boxes:
        keep[top:bottom, left:right] = 0
    filled = np.zeros_like(image)
    cv2.xphoto.inpaint(cv2.cvtColor(image, cv2.COLOR_BGR2Lab), keep, filled, cv2.xphoto.INPAINT_SHIFTMAP)
    return cv2.cvtColor(filled, cv2.COLOR_Lab2BGR)


def patch(image, patches, feather=12):
    """Cover a sprite with a soft-edged copy of nearby art, where inpainting leaves block seams."""
    for (left, top, right, bottom), (dx, dy) in patches:
        source = image[top + dy:bottom + dy, left + dx:right + dx].astype(float)
        weight = np.ones((bottom - top, right - left))
        ramp = np.linspace(0, 1, feather)
        weight[:feather] *= ramp[:, None]
        if left > 0:
            weight[:, :feather] *= ramp
        weight[:, -feather:] *= ramp[::-1]
        target = image[top:bottom, left:right]
        target[:] = source * weight[..., None] + target * (1 - weight[..., None])
    return image


def seamless(strip, overlap=48):
    """Cross-fade the right edge into the left so the strip tiles without a seam."""
    ramp = np.linspace(0, 1, overlap)[None, :, None]
    body = strip[:, :-overlap].astype(float)
    body[:, :overlap] = body[:, :overlap] * ramp + strip[:, -overlap:] * (1 - ramp)
    return body.astype(np.uint8)


def save(path, image, size=None):
    if size:
        image = cv2.resize(image, size, interpolation=cv2.INTER_AREA)
    if not cv2.imwrite(str(path), image, [cv2.IMWRITE_WEBP_QUALITY, 82]):
        raise OSError(f"cannot write {path}")


def main(sources, out):
    out.mkdir(parents=True, exist_ok=True)
    for number, (source, spec) in enumerate(zip(sources, LEVELS), start=1):
        image = cv2.imread(source)
        if image is None:
            raise FileNotFoundError(source)
        left, right = spec["x"]
        ground_y = spec["ground_y"]
        back = clean(patch(image[:ground_y + 12].copy(), spec.get("patch", [])), spec["erase"])[HUD_BOTTOM:ground_y, left:right]
        alpha = np.full(back.shape[:2], 255, np.uint8)
        alpha[:FADE] = np.linspace(0, 255, FADE, dtype=np.uint8)[:, None]
        save(out / f"{number}-back.webp", np.dstack([back, alpha]))

        start, end = spec["ground_x"]
        save(out / f"{number}-ground.webp", seamless(image[ground_y:, start:end]), GROUND_SIZE)
        x0, y0, x1, y1 = spec["ledge"]
        save(out / f"{number}-ledge.webp", image[y0:y1, x0:x1], LEDGE_SIZE)
        top = back[:8].reshape(-1, 3).mean(axis=0).astype(int)
        print(number, "sky 0x%02x%02x%02x" % (top[2], top[1], top[0]))


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(sys.argv[1:4], Path(sys.argv[4]))
