import Phaser from "phaser";
import { GROUND_ROW, LEVELS, PHYSICS, ROWS, TILE, type Level } from "../../../shared/levels";
import { MAX_HEARTS, type Run } from "../../../shared/rules";
import { playEffect } from "./audio";
import { Hero } from "./Hero";
import { createNightSky } from "./sky";
import { seenScenes, type SceneId } from "./story";
import { createSlimeAnimations } from "./slime";
import { createTextures } from "./textures";

export interface SceneEvents {
  onReady: () => void;
  onHud: (hud: { hearts: number; shards: number; bossHp: number | null }) => void;
  onStory: (scene: SceneId) => void;
  onWin: (run: Run) => void;
  onLose: () => void;
  onError: (message: string) => void;
}

const BOSS_HP = 3;
// Slightly beyond the boss's 420px aggro range, so it speaks before it charges.
const BOSS_STORY_RANGE = 430;
const INVULNERABLE_MS = 1200;
const STAR_MS = 6000;
const ENTRANCE_HEIGHT = 48;

type ArcadeSprite = Phaser.Physics.Arcade.Sprite;

export class LevelScene extends Phaser.Scene {
  private hero!: Hero;
  private level!: Level;
  private goal!: ArcadeSprite;
  private boss: ArcadeSprite | null = null;
  private walkers: ArcadeSprite[] = [];
  private movers: ArcadeSprite[] = [];
  private spawn = new Phaser.Math.Vector2();
  private hearts = MAX_HEARTS;
  private shards = 0;
  private bossHp = 0;
  private elapsed = 0;
  private safeUntil = 0;
  private bossSafeUntil = 0;
  private starMs = 0;
  private landingPending = false;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private finished = false;

  constructor(private readonly levelIndex: number, private readonly events_: SceneEvents) {
    super("level");
  }

  preload(): void {
    this.load.on("loaderror", () => this.events_.onError("Failed to load game assets"));
    this.load.spritesheet("hero", "/hero.png", { frameWidth: 140, frameHeight: 120 });
  }

  create(): void {
    if (!this.textures.exists("hero")) return;
    this.level = LEVELS[this.levelIndex]!;
    createTextures(this);
    createSlimeAnimations(this);

    const worldWidth = this.level.width * TILE;
    const worldHeight = ROWS * TILE;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight + 200);
    this.physics.world.setBoundsCollision(true, true, true, false);
    this.paintBackground(worldHeight);

    this.sparks = this.add
      .particles(0, 0, "spark", { speed: { min: 60, max: 170 }, lifespan: 420, scale: { start: 1, end: 0 }, emitting: false })
      .setDepth(6);
    const solids = this.buildTerrain();
    this.spawn.set(2 * TILE, GROUND_ROW * TILE - 36);
    this.hero = new Hero(this, this.spawn.x, ENTRANCE_HEIGHT);
    this.hero.setCollideWorldBounds(true);
    this.physics.add.collider(this.hero, solids);
    this.physics.add.collider(this.hero, this.movers);

    this.buildPickups();
    this.buildHazards();
    this.buildGoal();
    if (this.level.bossX !== undefined) this.buildBoss(this.level.bossX, solids);

    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight).startFollow(this.hero, true, 0.12, 0.12);
    this.emitHud();
    this.events_.onReady();
    this.hero.dropIn(() => {
      if (this.levelIndex === 0) this.tell("intro");
    });
  }

  override update(_time: number, delta: number): void {
    if (this.finished || !this.hero) return;
    const wasAirborne = !this.hero.body.blocked.down;
    // The run clock starts once the player has control.
    if (!this.hero.isEntering) this.elapsed += delta;
    else if (wasAirborne) this.landingPending = true;
    if (this.landingPending && !wasAirborne) this.thud();
    this.hero.step(delta);
    this.updateStar(delta);

    for (const walker of this.walkers.filter((w) => w.body?.enable)) {
      const { min, max } = walker.data.values as { min: number; max: number };
      if (walker.x <= min) walker.setVelocityX(60);
      else if (walker.x >= max) walker.setVelocityX(-60);
      walker.setFlipX((walker.body?.velocity.x ?? 0) < 0);
    }
    for (const mover of this.movers) {
      const { min, max } = mover.data.values as { min: number; max: number };
      if (mover.x <= min) mover.setVelocityX(70);
      else if (mover.x >= max) mover.setVelocityX(-70);
    }
    this.updateBoss();

    if (this.hero.y > ROWS * TILE + 60) this.damage(true);
  }

  private paintBackground(height: number): void {
    const [top, bottom] = this.level.sky;
    const { width, height: viewHeight } = this.scale;
    this.add.graphics().fillGradientStyle(top, top, bottom, bottom).fillRect(0, 0, width, viewHeight).setScrollFactor(0);
    createNightSky(this);
    const skyline = this.add.graphics().setScrollFactor(0.3, 1);
    skyline.fillStyle(0x0b1020, 0.45);
    for (let x = 0, i = 0; x < this.level.width * TILE; x += 90, i++) {
      const towerHeight = 90 + ((i * 53) % 140);
      skyline.fillRect(x, height - towerHeight, 64, towerHeight);
    }
  }

  private buildTerrain(): Phaser.Physics.Arcade.StaticGroup {
    const solids = this.physics.add.staticGroup();
    for (const [x, length] of this.level.ground) {
      for (let col = x; col < x + length; col++) {
        for (let row = GROUND_ROW; row < ROWS; row++) solids.create((col + 0.5) * TILE, (row + 0.5) * TILE, row === GROUND_ROW ? "ground" : "soil");
      }
    }
    for (const [x, row, length] of this.level.ledges) {
      for (let col = x; col < x + length; col++) {
        const tile = solids.create((col + 0.5) * TILE, row * TILE + 8, "ledge") as ArcadeSprite;
        // One-way: the hero can jump up through ledges.
        const body = tile.body as Phaser.Physics.Arcade.StaticBody;
        body.checkCollision.down = body.checkCollision.left = body.checkCollision.right = false;
      }
    }
    this.movers = this.level.movers.map(([x, row, length, travel]) => {
      const mover = this.physics.add.sprite((x + length / 2) * TILE, row * TILE + 8, "ledge");
      mover.setDisplaySize(length * TILE, 16).setImmovable(true).setDataEnabled();
      (mover.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      mover.data.set({ min: mover.x, max: mover.x + travel * TILE });
      return mover;
    });
    return solids;
  }

  private addPickups(points: Level["shards"], texture: "coin" | "heart" | "star", collect: () => void): void {
    for (const [x, row] of points) {
      const item = this.physics.add.staticSprite((x + 0.5) * TILE, (row + 0.5) * TILE, texture);
      // Horizontal squash reads as a spin; the static body keeps its original size.
      this.tweens.add({ targets: item, scaleX: 0.15, duration: 450, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.physics.add.overlap(this.hero, item, () => {
        this.burst(item, texture === "heart" ? 0xff5d7d : 0xffd166);
        item.destroy();
        collect();
        this.emitHud();
      });
    }
  }

  private thud(): void {
    this.landingPending = false;
    this.sparks.setParticleTint(0xd9e2ec).explode(14, this.hero.x, this.hero.body.bottom);
    this.cameras.main.shake(140, 0.006);
    playEffect("stomp");
  }

  private burst({ x, y }: ArcadeSprite, tint: number): void {
    this.sparks.setParticleTint(tint).explode(10, x, y);
  }

  private updateStar(delta: number): void {
    if (this.starMs <= 0) return;
    this.starMs -= delta;
    if (this.starMs <= 0) this.hero.clearTint();
  }

  private splat(enemy: ArcadeSprite): void {
    enemy.disableBody(false, false);
    enemy.play("blot-splat").once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => enemy.setVisible(false));
  }

  private defeat(walker: ArcadeSprite): void {
    this.burst(walker, 0x9b8cff);
    this.splat(walker);
    playEffect("stomp");
  }

  private buildPickups(): void {
    this.addPickups(this.level.shards, "coin", () => {
      this.shards++;
      playEffect("shard");
    });
    this.addPickups(this.level.hearts, "heart", () => {
      this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
      playEffect("heal");
    });
    this.addPickups(this.level.stars, "star", () => {
      this.starMs = STAR_MS;
      this.hero.setTint(0xffe066);
      playEffect("power");
    });
    for (const x of this.level.checkpoints) {
      const flag = this.physics.add.staticSprite(x * TILE, GROUND_ROW * TILE - 24, "flag").setTint(0x8899aa);
      this.physics.add.overlap(this.hero, flag, () => {
        if (flag.tintTopLeft !== 0x6ee7b7) playEffect("checkpoint");
        flag.setTint(0x6ee7b7);
        this.spawn.set(Math.max(this.spawn.x, flag.x), GROUND_ROW * TILE - 36);
      });
    }
  }

  private buildHazards(): void {
    for (const [x, length] of this.level.spikes) {
      for (let col = x; col < x + length; col++) {
        const spike = this.physics.add.staticSprite((col + 0.5) * TILE, GROUND_ROW * TILE - 8, "spike");
        (spike.body as Phaser.Physics.Arcade.StaticBody).setSize(26, 10).setOffset(3, 6);
        this.physics.add.overlap(this.hero, spike, () => this.damage(true));
      }
    }
    this.walkers = this.level.walkers.map(([x, row, patrol]) => {
      const walker = this.physics.add.sprite(x * TILE, (row + 1) * TILE - 16, "blot-idle-0").setScale(0.5).play("blot-idle");
      (walker.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setSize(56, 44).setOffset(12, 22);
      walker.setDataEnabled().setVelocityX(60);
      walker.data.set({ min: walker.x - patrol * TILE, max: walker.x + patrol * TILE });
      this.physics.add.overlap(this.hero, walker, () => {
        if (this.starMs > 0) this.defeat(walker);
        else if (this.isStomp(walker)) {
          this.defeat(walker);
          this.hero.bounce();
        } else this.damage(false);
      });
      return walker;
    });
  }

  private buildGoal(): void {
    this.goal = this.physics.add.staticSprite((this.level.goalX + 0.5) * TILE, GROUND_ROW * TILE - 32, "door");
    this.physics.add.overlap(this.hero, this.goal, () => this.win());
  }

  private buildBoss(tileX: number, solids: Phaser.Physics.Arcade.StaticGroup): void {
    this.bossHp = BOSS_HP;
    this.goal.disableBody(true, true);
    const boss = this.physics.add.sprite(tileX * TILE, (GROUND_ROW - 2) * TILE, "warden-idle-0").setScale(1.15).play("warden-idle");
    (boss.body as Phaser.Physics.Arcade.Body).setSize(64, 48).setOffset(8, 18);
    this.physics.add.collider(boss, solids);
    this.physics.add.overlap(this.hero, boss, () => this.hitBoss());
    this.boss = boss;
  }

  private tell(scene: SceneId): void {
    if (seenScenes.has(scene)) return;
    seenScenes.add(scene);
    this.scene.pause();
    this.events_.onStory(scene);
  }

  private updateBoss(): void {
    const { boss } = this;
    if (!boss?.body?.enable) return;
    if (Math.abs(this.hero.x - boss.x) < BOSS_STORY_RANGE) this.tell("boss");
    const distance = this.hero.x - boss.x;
    const speed = 60 + (BOSS_HP - this.bossHp) * 35;
    const stunned = this.time.now < this.bossSafeUntil;
    boss.setVelocityX(!stunned && Math.abs(distance) < 420 ? Math.sign(distance) * speed : 0);
    boss.setAlpha(stunned ? 0.5 : 1);
  }

  private isStomp(target: ArcadeSprite): boolean {
    const hero = this.hero.body;
    const enemy = target.body as Phaser.Physics.Arcade.Body;
    return hero.velocity.y > 0 && hero.bottom - enemy.top < 20;
  }

  private hitBoss(): void {
    const { boss } = this;
    if (!boss) return;
    const stunned = this.time.now < this.bossSafeUntil;
    if (!this.isStomp(boss)) {
      if (!stunned) this.damage(false);
      return;
    }
    this.hero.bounce();
    if (stunned) return;
    this.bossHp--;
    playEffect("bossHit");
    this.bossSafeUntil = this.time.now + INVULNERABLE_MS;
    if (this.bossHp === 0) {
      this.splat(boss);
      this.goal.enableBody(false, this.goal.x, this.goal.y, true, true);
    }
    this.emitHud();
  }

  private damage(respawn: boolean): void {
    if (this.finished) return;
    const fellOut = this.hero.y > ROWS * TILE;
    if ((this.time.now < this.safeUntil || this.starMs > 0) && !fellOut) return;
    this.safeUntil = this.time.now + INVULNERABLE_MS;
    this.hearts--;
    playEffect("hurt");
    this.emitHud();
    if (this.hearts <= 0) {
      this.finish();
      playEffect("lose");
      this.events_.onLose();
      return;
    }
    if (respawn) {
      this.hero.body.reset(this.spawn.x, this.spawn.y);
    } else {
      this.hero.setVelocity(this.hero.flipX ? 200 : -200, -PHYSICS.jumpVelocity * 0.5);
    }
    this.tweens.add({ targets: this.hero, alpha: 0.3, duration: 100, yoyo: true, repeat: 5 });
  }

  private win(): void {
    if (this.finished) return;
    this.finish();
    playEffect("win");
    this.events_.onWin({ level: this.levelIndex, shards: this.shards, hearts: this.hearts, timeMs: Math.round(this.elapsed) });
  }

  private finish(): void {
    this.finished = true;
    this.physics.pause();
    this.anims.pauseAll();
  }

  private emitHud(): void {
    this.events_.onHud({ hearts: this.hearts, shards: this.shards, bossHp: this.bossHp > 0 ? this.bossHp : null });
  }
}
