import Phaser from "phaser";
import { PHYSICS } from "../../../shared/levels";
import { playEffect } from "./audio";
import { controls } from "./controls";

const ACCELERATION = 620;
const RUN_THRESHOLD = 150;
const COYOTE_MS = 100;
const BUFFER_MS = 120;
const LAND_MS = 90;

const ANIMATIONS = [
  { key: "idle", start: 0, frameRate: 6 },
  { key: "walk", start: 5, frameRate: 10 },
  { key: "run", start: 10, frameRate: 14 },
] as const;

const JUMP_FRAME = { launch: 15, rise: 16, apex: 17, fall: 18, land: 19 } as const;

export class Hero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private coyote = 0;
  private buffer = 0;
  private landing = 0;
  private jumpHeld = false;
  private wasGrounded = true;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "hero", 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(0.6).setDepth(5);
    this.body.setSize(36, 92).setOffset(22, 26).setMaxVelocityY(720);
    for (const { key, start, frameRate } of ANIMATIONS) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({ key, frames: scene.anims.generateFrameNumbers("hero", { start, end: start + 4 }), frameRate, repeat: -1 });
    }
  }

  bounce(): void {
    this.setVelocityY(-PHYSICS.jumpVelocity * 0.7);
  }

  step(delta: number): void {
    const grounded = this.body.blocked.down || this.body.touching.down;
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
