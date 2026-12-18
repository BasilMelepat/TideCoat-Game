import Phaser from "phaser";
import { PHYSICS } from "../../../shared/levels";
import { playEffect } from "./audio";
import { controls } from "./controls";

const ACCELERATION = 620;
const RUN_THRESHOLD = 150;
const COYOTE_MS = 100;
const BUFFER_MS = 120;
const LAND_MS = 90;
const ENTRANCE_LAND_MS = 380;
const ENTRANCE_DIVE_SPEED = 300;
export const HERO_SCALE = 0.85;
// Frame-space hit box; the spawn height is derived from it so the two cannot drift.
const BODY = { width: 36, height: 92, x: 52, y: 26 } as const;
/** Distance from the sprite centre down to the feet, in world units. */
export const HERO_FOOT_OFFSET = (BODY.y + BODY.height - 60) * HERO_SCALE;

const ANIMATIONS = [
  // Mostly still, with a blink.
  { key: "idle", frames: [0, 0, 0, 0, 0, 0, 0, 3], frameRate: 4 },
  { key: "walk", frames: [5, 6, 7, 8, 9], frameRate: 10 },
  { key: "run", frames: [10, 11, 12, 13, 14], frameRate: 14 },
] as const;

const JUMP_FRAME = { launch: 15, rise: 16, apex: 17, fall: 18, land: 19 } as const;

export class Hero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private coyote = 0;
  private buffer = 0;
  private landing = 0;
  private jumpHeld = false;
  private wasGrounded = true;
  private entrance: { poseMs: number; onDone: () => void } | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "hero", 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(HERO_SCALE).setDepth(5);
    this.body.setSize(BODY.width, BODY.height).setOffset(BODY.x, BODY.y).setMaxVelocityY(720);
    for (const { key, frames, frameRate } of ANIMATIONS) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({ key, frames: scene.anims.generateFrameNumbers("hero", { frames: [...frames] }), frameRate, repeat: -1 });
    }
  }

  /** Falls in from above and holds the landing crouch; input is ignored until it finishes. */
  dropIn(onDone: () => void): void {
    this.entrance = { poseMs: ENTRANCE_LAND_MS, onDone };
    this.wasGrounded = false;
    this.setFrame(JUMP_FRAME.apex);
  }

  get isEntering(): boolean {
    return this.entrance !== null;
  }

  bounce(): void {
    this.setVelocityY(-PHYSICS.jumpVelocity * 0.7);
  }

  step(delta: number): void {
    const grounded = this.body.blocked.down || this.body.touching.down;
    if (this.entrance) {
      this.stepEntrance(delta, grounded, this.entrance);
      return;
    }
    const direction = Number(controls.right) - Number(controls.left);

    this.setAccelerationX(direction * ACCELERATION * (direction * this.body.velocity.x < 0 ? 3 : 1));
    this.setDragX(direction === 0 ? 1400 : 0);
    this.body.setMaxVelocityX(PHYSICS.maxSpeed);
    if (direction !== 0) this.setFlipX(direction < 0);

    this.coyote = grounded ? COYOTE_MS : this.coyote - delta;
    this.buffer = controls.jump && !this.jumpHeld ? BUFFER_MS : this.buffer - delta;
    if (this.buffer > 0 && this.coyote > 0) {
      this.setVelocityY(-PHYSICS.jumpVelocity);
      playEffect("jump");
      this.buffer = this.coyote = 0;
    }
    // Releasing early cuts the ascent, giving variable jump height.
    if (!controls.jump && this.jumpHeld && this.body.velocity.y < 0) this.setVelocityY(this.body.velocity.y * 0.5);
    this.jumpHeld = controls.jump;

    this.landing = grounded && !this.wasGrounded ? LAND_MS : this.landing - delta;
    this.wasGrounded = grounded;
    this.animate(grounded);
  }

  private stepEntrance(delta: number, grounded: boolean, entrance: NonNullable<Hero["entrance"]>): void {
    // Keeps a button held through the entrance from firing a jump the moment it ends.
    this.jumpHeld = controls.jump;
    this.anims.stop();
    if (!grounded) {
      this.setFrame(this.body.velocity.y < ENTRANCE_DIVE_SPEED ? JUMP_FRAME.apex : JUMP_FRAME.fall);
      return;
    }
    this.setFrame(JUMP_FRAME.land);
    entrance.poseMs -= delta;
    if (entrance.poseMs > 0) return;
    this.entrance = null;
    this.wasGrounded = true;
    entrance.onDone();
  }

  private animate(grounded: boolean): void {
    const { x, y } = this.body.velocity;
    if (!grounded) {
      const frame = y < -380 ? JUMP_FRAME.launch : y < -120 ? JUMP_FRAME.rise : y < 120 ? JUMP_FRAME.apex : JUMP_FRAME.fall;
      this.anims.stop();
      this.setFrame(frame);
    } else if (this.landing > 0 && Math.abs(x) < RUN_THRESHOLD) {
      this.anims.stop();
      this.setFrame(JUMP_FRAME.land);
    } else {
      const speed = Math.abs(x);
      this.anims.play(speed > RUN_THRESHOLD ? "run" : speed > 10 ? "walk" : "idle", true);
    }
  }
}
