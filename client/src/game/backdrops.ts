import type Phaser from "phaser";

/** Painted art per level, indexed like LEVELS. */
export const BACKDROPS = [
  { sky: 0x343b51, openSky: true },
  { sky: 0x131b36, openSky: true },
  { sky: 0x284147, openSky: false },
] as const;

export const loadBackdrop = (scene: Phaser.Scene, level: number): void => {
  for (const part of ["back", "ground", "ledge"]) scene.load.image(`${part}-${level}`, `/bg/${level + 1}-${part}.webp`);
};
