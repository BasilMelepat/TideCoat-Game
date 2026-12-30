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
const BODY = { width: 36, height: 92, x: 52, y: 20 } as const;
/** Distance from the sprite centre down to the feet, in world units. */
export const HERO_FOOT_OFFSET = (BODY.y + BODY.height - 60) * HERO_SCALE;

const ANIMATIONS = [
  // Mostly still, with a blink.
  { key: "idle", frames: [0, 0, 0, 0, 0, 0, 0, 3], frameRate: 4 },
  { key: "walk", frames: [5, 6, 7, 8, 9], frameRate: 10 },
  { key: "run", frames: [10, 11, 12, 13, 14], frameRate: 14 },
] as const;

const JUMP_FRAME = { launch: 15, rise: 16, apex: 17, fall: 18, land: 19 } as const;

/** A ledge corner the hero can catch. `side` is the direction from the hero toward the ledge. */
export interface ClimbEdge {
  x: number;
  y: number;
  side: 1 | -1;
}

export const CLIMB_SHEET = { key: "hero-climb", url: "/hero-climb.png", frameWidth: 216, frameHeight: 336 } as const;
// The sheet is drawn at twice the game sprite's resolution.
const CLIMB_SCALE = (HERO_SCALE / 2) * 0.8;
// Per frame: time on screen and the ledge corner's position inside the cell (px). The corner stays pinned while the pose changes.
const CLIMB_FRAMES = [
  { ms: 170, corner: [138, 14] },
  { ms: 170, corner: [143, 47] },
  { ms: 130, corner: [158, 73] },
  { ms: 130, corner: [97, 166] },
  { ms: 130, corner: [71, 164] },
  { ms: 160, corner: [24, 179] },
] as const;
/** How far past the corner the hero stands once up. */
const CLIMB_LANDING_OFFSET = 24;
const GRAB_REACH = { inside: 6, outside: 14, handsMin: 0, handsMax: 48 } as const;
const GRAB_MIN_RISE_SPEED = -60;

export class Hero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private coyote = 0;
  private buffer = 0;
  private landing = 0;
  private jumpHeld = false;
  private wasGrounded = true;
  private entrance: { poseMs: number; onDone: () => void } | null = null;
  private edges: readonly ClimbEdge[] = [];
  private climb: { edge: ClimbEdge; elapsed: number } | null = null;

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

  get isClimbing(): boolean {
    return this.climb !== null;
  }

  setEdges(edges: readonly ClimbEdge[]): void {
    this.edges = edges;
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
    if (this.climb) {
      this.stepClimb(delta, this.climb);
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
    const edge = grounded ? undefined : this.findGrabbableEdge(direction);
    if (edge) this.startClimb(edge);
    else this.animate(grounded);
  }

  private findGrabbableEdge(direction: number): ClimbEdge | undefined {
    if (direction === 0 || this.body.velocity.y < GRAB_MIN_RISE_SPEED) return undefined;
    const { top, left, right } = this.body;
    return this.edges.find(({ x, y, side }) => {
      if (side !== direction) return false;
      const gap = side > 0 ? x - right : left - x;
      const hands = y - top;
      return gap >= -GRAB_REACH.inside && gap <= GRAB_REACH.outside && hands >= GRAB_REACH.handsMin && hands <= GRAB_REACH.handsMax;
    });
  }

  private startClimb(edge: ClimbEdge): void {
    this.climb = { edge, elapsed: 0 };
    this.body.enable = false;
    this.setVelocity(0, 0).setAcceleration(0, 0);
    this.setTexture(CLIMB_SHEET.key).setScale(CLIMB_SCALE).setFlipX(edge.side < 0);
    this.anims.stop();
    this.poseClimb(0, edge);
  }

  private stepClimb(delta: number, climb: NonNullable<Hero["climb"]>): void {
    // A button held through the climb must not fire a jump the moment it ends.
    this.jumpHeld = controls.jump;
    climb.elapsed += delta;
    let remaining = climb.elapsed;
    const index = CLIMB_FRAMES.findIndex(({ ms }) => (remaining -= ms) < 0);
    if (index < 0) {
      this.finishClimb(climb.edge);
      return;
    }
    this.poseClimb(index, climb.edge);
  }

  private poseClimb(index: number, { x, y }: ClimbEdge): void {
    const [cornerX, cornerY] = CLIMB_FRAMES[index]!.corner;
    this.setFrame(index).setOrigin(cornerX / CLIMB_SHEET.frameWidth, cornerY / CLIMB_SHEET.frameHeight).setPosition(x, y);
  }

  private finishClimb({ x, y, side }: ClimbEdge): void {
    this.climb = null;
    this.setTexture("hero", 0).setScale(HERO_SCALE).setOrigin(0.5).setFlipX(side < 0);
    this.enableBody(true, x + side * CLIMB_LANDING_OFFSET, y - HERO_FOOT_OFFSET - 1, true, true);
    this.body.setSize(BODY.width, BODY.height).setOffset(BODY.x, BODY.y);
    this.setVelocity(0, 0);
    this.wasGrounded = true;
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
