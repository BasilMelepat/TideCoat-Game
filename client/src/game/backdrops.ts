import type Phaser from "phaser";

/**
 * Painted art per level, indexed like LEVELS. `fullHeight` stretches the painting over the whole world height, so
 * ground and platforms are front layers and gaps show the backdrop; `caps` adds painted edges to each gap; otherwise `floor`, the source row of the walkway
 * line, is anchored to the ground top.
 */
export const BACKDROPS = [
  { sky: 0x3c4a66, openSky: true, fullHeight: true, floor: 375, caps: true },
  { sky: 0x131b36, openSky: true, fullHeight: false, floor: 408, caps: false },
  { sky: 0x284147, openSky: false, fullHeight: false, floor: 408, caps: false },
  { sky: 0x2a3a52, openSky: true, fullHeight: true, floor: 375, caps: true },
  { sky: 0x3a1c1c, openSky: false, fullHeight: false, floor: 408, caps: false },
] as const;

export const loadBackdrop = (scene: Phaser.Scene, level: number): void => {
  for (const part of BACKDROPS[level]!.caps ? ["back", "ground", "ledge", "pit-start", "pit-end"] : ["back", "ground", "ledge"]) scene.load.image(`${part}-${level}`, `/bg/${level + 1}-${part}.webp`);
};
