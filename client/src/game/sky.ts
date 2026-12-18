import type Phaser from "phaser";
import { COMET_FLIGHT_MS, COMET_INTERVAL_MS, createStars } from "./stars";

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

  const tail = scene.add.graphics();
  tail.fillStyle(0xbfe9ff, 0.35).fillTriangle(-110, 0, 0, -3, 0, 3);
  tail.fillStyle(0xffffff).fillCircle(0, 0, 3);
  const comet = scene.add.container(0, 0, [tail]).setScrollFactor(0).setDepth(depth).setAngle(18).setVisible(false);

  const launch = (): void => {
    comet.setPosition(left - 20, top + height * 0.08).setAlpha(1).setVisible(true);
    scene.tweens.add({
      targets: comet,
      x: left + width * 0.75,
      y: top + height * 0.08 + Math.tan((18 * Math.PI) / 180) * (width * 0.75 + 20),
      alpha: 0,
      duration: COMET_FLIGHT_MS,
      ease: "Sine.easeIn",
      onComplete: () => comet.setVisible(false),
    });
  };
  const timer = scene.time.addEvent({ delay: COMET_INTERVAL_MS, callback: launch, loop: true });

  return () => {
    timer.remove();
    for (const object of [...stars, comet]) {
      scene.tweens.killTweensOf(object);
      object.destroy();
    }
  };
};
