import type Phaser from "phaser";

const COOLDOWN_MS = 2200;
const WARNING_MS = 400;
const SPEED = 150;
const LIFETIME_MS = 2600;

type Sprite = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;

/** Holds the attack pose as a warning, then sends a low shot that the hero can jump. */
export const tryShoot = (scene: Phaser.Scene, shooter: Phaser.Physics.Arcade.Sprite, hero: Phaser.Physics.Arcade.Sprite, tint: number, attackFrame: number, range: number, onHit: () => void): void => {
  const dx = hero.x - shooter.x;
  const nextShot = (shooter.getData("nextShot") as number | undefined) ?? 0;
  if (scene.time.now < nextShot || Math.abs(dx) > range || Math.abs(hero.y - shooter.y) > 120) return;
  const body = shooter.body as Phaser.Physics.Arcade.Body;
  shooter.setData("nextShot", scene.time.now + COOLDOWN_MS).setData("aiming", true).setFlipX(dx < 0);
  shooter.anims.pause();
  shooter.setFrame(attackFrame);
  scene.time.delayedCall(WARNING_MS, () => {
    shooter.setData("aiming", false);
    if (!shooter.body?.enable) return;
    shooter.anims.resume();
    const shot = scene.physics.add.sprite(shooter.x, body.bottom - 14, "spark").setTint(tint).setScale(2).setDepth(5);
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
