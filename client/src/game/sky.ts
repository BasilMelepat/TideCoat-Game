import type Phaser from "phaser";
import { COMET_FLIGHT_MS, COMET_INTERVAL_MS, createStars } from "./stars";

export const createNightSky = (scene: Phaser.Scene): void => {
  const { width, height } = scene.scale;

  for (const { x, y, radius, period, delay } of createStars(70)) {
    const star = scene.add.circle(x * width, y * height * 0.6, radius, 0xfff6d8).setScrollFactor(0);
    scene.tweens.add({ targets: star, alpha: 0.15, duration: period / 2, delay, yoyo: true, repeat: -1 });
  }

  const tail = scene.add.graphics();
  tail.fillStyle(0xbfe9ff, 0.35).fillTriangle(-110, 0, 0, -3, 0, 3);
  tail.fillStyle(0xffffff).fillCircle(0, 0, 3);
  const comet = scene.add.container(0, 0, [tail]).setScrollFactor(0).setAngle(18).setVisible(false);

  const launch = (): void => {
    comet.setPosition(-20, height * 0.08).setAlpha(1).setVisible(true);
    scene.tweens.add({
      targets: comet,
      x: width * 0.75,
      y: height * 0.08 + Math.tan((18 * Math.PI) / 180) * (width * 0.75 + 20),
      alpha: 0,
      duration: COMET_FLIGHT_MS,
      ease: "Sine.easeIn",
      onComplete: () => comet.setVisible(false),
    });
  };
  scene.time.addEvent({ delay: COMET_INTERVAL_MS, callback: launch, loop: true });
};
