import type Phaser from "phaser";

const COOLDOWN_MS = 2200;
const WARNING_MS = 400;
const SPEED = 150;
const LIFETIME_MS = 2600;

type Sprite = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;

/** Flashes the shooter as a warning, then sends a low shot that the hero can jump. */
export const tryShoot = (scene: Phaser.Scene, shooter: Phaser.Physics.Arcade.Sprite, hero: Phaser.Physics.Arcade.Sprite, tint: number, range: number, onHit: () => void): void => {
  const dx = hero.x - shooter.x;
  const nextShot = (shooter.getData("nextShot") as number | undefined) ?? 0;
  if (scene.time.now < nextShot || Math.abs(dx) > range || Math.abs(hero.y - shooter.y) > 120) return;
  shooter.setData("nextShot", scene.time.now + COOLDOWN_MS).setTintFill(0xffffff);
  scene.time.delayedCall(WARNING_MS, () => {
    shooter.clearTint();
    if (!shooter.body?.enable) return;
    const shot = scene.physics.add.sprite(shooter.x, shooter.y + 8, "spark").setTint(tint).setScale(1.6).setDepth(5);
    shot.body.setAllowGravity(false);
    shot.setVelocityX(Math.sign(hero.x - shooter.x || 1) * SPEED);
    const collider = scene.physics.add.overlap(hero, shot, () => {
      discard();
      onHit();
    });
    const discard = (): void => {
      collider.destroy();
      shot.destroy();
    };
    scene.time.delayedCall(LIFETIME_MS, () => shot.active && discard());
  });
};
