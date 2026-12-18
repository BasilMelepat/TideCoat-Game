import type Phaser from "phaser";

/**
 * Painted art per level, indexed like LEVELS. `floor` is the source row of the walkway line, which sits on the
 * ground top; `fullHeight` scales the painting to the whole world height so the ground overlaps it as a front layer.
 */
export const BACKDROPS = [
  { sky: 0x2b3250, openSky: true, pit: true, fullHeight: true, floor: 375 },
  { sky: 0x131b36, openSky: true, pit: false, fullHeight: false, floor: 408 },
  { sky: 0x284147, openSky: false, pit: false, fullHeight: false, floor: 408 },
] as const;

export const loadBackdrop = (scene: Phaser.Scene, level: number): void => {
  for (const part of BACKDROPS[level]!.pit ? ["back", "ground", "ledge", "pit"] : ["back", "ground", "ledge"]) scene.load.image(`${part}-${level}`, `/bg/${level + 1}-${part}.webp`);
};
