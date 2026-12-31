import type Phaser from "phaser";

const WINDUP_MS = 350;
const COOLDOWN_MS = 1500;
const SLASH_MS = 140;
const REACH_MARGIN = 34;
const MAX_VERTICAL_GAP = 70;

/** Stops, holds the attack pose as a warning, then slashes: the hero is hit only if still in reach when the swing lands. */
export const tryMelee = (scene: Phaser.Scene, attacker: Phaser.Physics.Arcade.Sprite, hero: Phaser.Physics.Arcade.Sprite, attackFrame: number, onHit: () => void): void => {
  const body = attacker.body as Phaser.Physics.Arcade.Body;
  const reach = body.width / 2 + REACH_MARGIN;
  const dx = hero.x - attacker.x;
  const nextSwing = (attacker.getData("nextSwing") as number | undefined) ?? 0;
  if (scene.time.now < nextSwing || attacker.getData("aiming") || Math.abs(dx) > reach + body.width / 2 || Math.abs(hero.y - attacker.y) > MAX_VERTICAL_GAP) return;

  const facing = Math.sign(dx) || 1;
  const walkSpeed = body.velocity.x;
  attacker.setData("nextSwing", scene.time.now + COOLDOWN_MS).setData("aiming", true).setVelocityX(0).setFlipX(facing < 0);
  attacker.anims.pause();
  attacker.setFrame(attackFrame);
  scene.time.delayedCall(WINDUP_MS, () => {
    attacker.setData("aiming", false);
    if (!attacker.body?.enable) return;
    attacker.anims.resume();
    attacker.setVelocityX(walkSpeed || facing * 60);
    const slash = scene.add.graphics().setDepth(6);
    slash.lineStyle(4, 0xffffff, 0.9).beginPath().arc(attacker.x + facing * body.width * 0.5, body.center.y, reach * 0.8, facing > 0 ? -1.1 : Math.PI - 1.1, facing > 0 ? 1.1 : Math.PI + 1.1).strokePath();
    scene.time.delayedCall(SLASH_MS, () => slash.destroy());
    const stillInReach = Math.abs(hero.x - attacker.x) <= reach + body.width / 2 && Math.abs(hero.y - attacker.y) <= MAX_VERTICAL_GAP;
    if (stillInReach) onHit();
  });
};
