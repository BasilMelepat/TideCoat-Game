#!/usr/bin/env python3
"""Install painted art for one level: backdrop, ground strip and platform strip.

usage: python3 -I tools/import_level_art.py <level 1-3> <back.png> <ground.png> <ledge.png> client/public/bg

Ground and ledge must be transparent PNGs; they are cropped to their outline. The backdrop keeps its own
transparency and also fades in over its top rows.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

BACK_SIZE = (1584, 408)
FADE = 40  # top rows fade into the level's sky colour
WIDTHS = {"ground": 2048, "ledge": 1024}


def crop_to_art(image):
    rgba = image.convert("RGBA")
    return rgba.crop(rgba.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox())


def save(path, image):
    image.save(path, quality=84, method=6)


def main(level, back, ground, ledge, out):
    out.mkdir(parents=True, exist_ok=True)
    backdrop = Image.open(back).convert("RGBA").resize(BACK_SIZE, Image.LANCZOS)
    pixels = np.array(backdrop)
    fade = np.full(pixels.shape[:2], 255, np.uint8)
    fade[:FADE] = np.linspace(0, 255, FADE, dtype=np.uint8)[:, None]
    pixels[..., 3] = np.minimum(pixels[..., 3], fade)
    save(out / f"{level}-back.webp", Image.fromarray(pixels))
    solid = pixels[FADE:FADE + 80, :, 3] > 240
    sky = pixels[FADE:FADE + 80, :, :3][solid].mean(axis=0).astype(int) // 2
    print(f"sky 0x{sky[0]:02x}{sky[1]:02x}{sky[2]:02x}")
    for name, source in (("ground", ground), ("ledge", ledge)):
        art = crop_to_art(Image.open(source))
        width = WIDTHS[name]
        art = art.resize((width, round(art.height * width / art.width)), Image.LANCZOS)
        save(out / f"{level}-{name}.webp", art)
        print(name, art.size)


if __name__ == "__main__":
    if len(sys.argv) != 6:
        sys.exit(__doc__)
    main(sys.argv[1], *sys.argv[2:5], Path(sys.argv[5]))
