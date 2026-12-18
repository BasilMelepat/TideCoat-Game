import type Phaser from "phaser";
import { createStars } from "./stars";

/** Returns a disposer so the sky can be rebuilt when the viewport changes. */
export const createNightSky = (
  scene: Phaser.Scene,
  { x: left, y: top, width, height }: Phaser.Geom.Rectangle,
  { depth, band }: { depth: number; band: number },
): (() => void) => {
  const stars = createStars(70).map(({ x, y, radius, period, delay }) => {
    const star = scene.add.circle(left + x * width, top + y * height * band, radius, 0xfff6d8).setScrollFactor(0).setDepth(depth);
    scene.tweens.add({ targets: star, alpha: 0.15, duration: period / 2, delay, yoyo: true, repeat: -1 });
    return star;
  });

  return () => {
    for (const object of stars) {
      scene.tweens.killTweensOf(object);
      object.destroy();
    }
  };
};
