import Phaser from "phaser";
import { GROUND_ROW, LEVELS, PHYSICS, ROWS, TILE, type Level } from "../../../shared/levels";
import { MAX_HEARTS, type Run } from "../../../shared/rules";
import { playEffect } from "./audio";
import { CLIMB_SHEET, type ClimbEdge, Hero, HERO_FOOT_OFFSET } from "./Hero";
import { BACKDROPS, loadBackdrop } from "./backdrops";
import { tryMelee } from "./melee";
import { createEnemyAnimations, ENEMY_KINDS, ENEMY_SHEET, frameOf, LEVEL_ENEMIES, pickShooters, POSE } from "./enemies";
import { tryShoot } from "./shooting";
import { createNightSky } from "./sky";
import { seenScenes, type SceneId } from "./story";
import { createTextures } from "./textures";
import { canvasSize, type Viewport } from "./viewport";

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
/** Platform art is taller than its 16-unit collision slab: the lanterns hang below it. */
const LEDGE_ART_HEIGHT = 34;
/** Keeps flags and the exit in proportion with the hero. */
const PROP_SCALE = 1.4;
const SHOT_RANGE = 340;
const SHOT_RANGE_PORTRAIT = 180;
const BOSS_STORY_RANGE = 430;
// The narrow portrait view needs the boss on screen before it speaks.
const BOSS_STORY_RANGE_PORTRAIT = 145;
const LOOK_AHEAD = 50;
const PORTRAIT_GROUND_DEPTH = 3 * TILE;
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
  private skyFill!: Phaser.GameObjects.Graphics;
  private backdrop!: Phaser.GameObjects.Image;
  private disposeSky: (() => void) | null = null;
  private landingPending = false;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private finished = false;

  constructor(private readonly levelIndex: number, private readonly events_: SceneEvents, private viewport: Viewport) {
    super("level");
  }

  preload(): void {
    this.load.on("loaderror", () => this.events_.onError("Failed to load game assets"));
    this.load.spritesheet("hero", "/hero.png", { frameWidth: 140, frameHeight: 120 });
    this.load.spritesheet(CLIMB_SHEET.key, CLIMB_SHEET.url, { frameWidth: CLIMB_SHEET.frameWidth, frameHeight: CLIMB_SHEET.frameHeight });
    loadBackdrop(this, this.levelIndex);
    this.load.spritesheet(ENEMY_SHEET.key, ENEMY_SHEET.url, { frameWidth: ENEMY_SHEET.frameWidth, frameHeight: ENEMY_SHEET.frameHeight });
  }

  create(): void {
    if (!["hero", CLIMB_SHEET.key, ENEMY_SHEET.key, `back-${this.levelIndex}`, `ground-${this.levelIndex}`, `ledge-${this.levelIndex}`, ...(BACKDROPS[this.levelIndex]!.caps ? [`pit-start-${this.levelIndex}`, `pit-end-${this.levelIndex}`] : [])].every((key) => this.textures.exists(key))) return;
    this.level = LEVELS[this.levelIndex]!;
    createTextures(this);
    createEnemyAnimations(this);

    const worldWidth = this.level.width * TILE;
    const worldHeight = ROWS * TILE;
    this.physics.world.setBounds(0, this.viewTop(), worldWidth, worldHeight + 200 - this.viewTop());
    this.physics.world.setBoundsCollision(true, true, true, false);
    this.paintBackground();

    this.sparks = this.add
      .particles(0, 0, "spark", { speed: { min: 60, max: 170 }, lifespan: 420, scale: { start: 1, end: 0 }, emitting: false })
      .setDepth(6);
    const solids = this.buildTerrain();
    this.spawn.set(2 * TILE, GROUND_ROW * TILE - HERO_FOOT_OFFSET - 2);
    this.hero = new Hero(this, this.spawn.x, this.viewTop() + ENTRANCE_HEIGHT);
    this.hero.setCollideWorldBounds(true).setEdges(this.climbEdges());
    this.physics.add.collider(this.hero, solids);
    this.physics.add.collider(this.hero, this.movers);

    this.buildPickups();
    this.buildHazards();
    this.buildGoal();
    if (this.level.bossX !== undefined) this.buildBoss(this.level.bossX, solids);

    this.cameras.main.startFollow(this.hero, true, 0.12, 0.12);
    this.applyViewport(this.viewport);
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
      const shot = walker.getData("shot") as number | null;
      const range = this.viewport.portrait ? SHOT_RANGE_PORTRAIT : SHOT_RANGE;
      if (!walker.getData("aiming")) walker.setFlipX(walker.body!.velocity.x < 0);
      if (!this.hero.isEntering && !this.hero.isClimbing) tryMelee(this, walker, this.hero, frameOf(LEVEL_ENEMIES[this.levelIndex]!, POSE.attack), () => this.damage(false));
      if (shot !== null && !this.hero.isEntering) tryShoot(this, walker, this.hero, shot, frameOf(LEVEL_ENEMIES[this.levelIndex]!, POSE.attack), range, () => this.damage(false));
    }
    for (const mover of this.movers) {
      const { min, max } = mover.data.values as { min: number; max: number };
      if (mover.x <= min) mover.setVelocityX(70);
      else if (mover.x >= max) mover.setVelocityX(-70);
      (mover.getData("art") as Phaser.GameObjects.TileSprite).setPosition(mover.x - mover.displayWidth / 2, mover.y - 8);
    }
    this.updateBoss();
    this.lookAhead();

    if (this.hero.y > ROWS * TILE + 60) this.damage(true);
  }

  private viewBottom(): number {
    return this.viewport.portrait ? GROUND_ROW * TILE + PORTRAIT_GROUND_DEPTH : ROWS * TILE;
  }

  /** Tall screens see extra sky above the level instead of empty space below it. */
  private viewTop(): number {
    return Math.min(0, this.viewBottom() - this.viewport.height);
  }

  applyViewport(viewport: Viewport): void {
    this.viewport = viewport;
    if (!this.skyFill) return;
    const size = canvasSize(viewport);
    // Zoom scales screen-fixed objects about the canvas centre, so the sky is laid out around it.
    const screen = new Phaser.Geom.Rectangle((size.width - viewport.width) / 2, (size.height - viewport.height) / 2, viewport.width, viewport.height);
    const { sky, openSky } = BACKDROPS[this.levelIndex]!;
    this.skyFill.clear().fillStyle(sky).fillRectShape(screen);
    this.disposeSky?.();
    // Outdoor art hides the sky, so stars are drawn over its upper band.
    this.disposeSky = createNightSky(this, screen, openSky ? { depth: -0.5, band: 0.2 } : { depth: -1.5, band: 0.6 });
    this.placeBackdrop(screen.x);
    const worldWidth = this.level.width * TILE;
    this.physics.world.setBounds(0, this.viewTop(), worldWidth, ROWS * TILE + 200 - this.viewTop());
    this.cameras.main.setSize(size.width, size.height).setZoom(viewport.zoom).setBounds(0, this.viewTop(), worldWidth, this.viewBottom() - this.viewTop());
  }

  private lookAhead(): void {
    const target = this.viewport.portrait ? (this.hero.flipX ? LOOK_AHEAD : -LOOK_AHEAD) : 0;
    const { followOffset } = this.cameras.main;
    followOffset.x = Phaser.Math.Linear(followOffset.x, target, 0.05);
  }

  private paintBackground(): void {
    const groundY = GROUND_ROW * TILE;
    this.skyFill = this.add.graphics().setScrollFactor(0).setDepth(-2);
    const { fullHeight, floor } = BACKDROPS[this.levelIndex]!;
    this.backdrop = this.add.image(0, groundY, `back-${this.levelIndex}`).setOrigin(0, 1).setDepth(-1);
    if (fullHeight) {
      this.backdrop.setScale((ROWS * TILE) / this.backdrop.height).setY(ROWS * TILE);
    } else {
      const scale = groundY / floor;
      this.backdrop.setScale(scale).setY(groundY + (this.backdrop.height - floor) * scale);
    }
    // Levels with a partial backdrop darken the pits below it; full-height art shows through instead.
    if (!fullHeight) this.add.rectangle(0, groundY, this.level.width * TILE, (ROWS - GROUND_ROW) * TILE, 0x05070f, 0.8).setOrigin(0).setDepth(-0.8);
  }

  /** Parallax rate is chosen so the painting spans the whole level exactly once, with no repeats. */
  private placeBackdrop(screenX: number): void {
    const { width } = this.viewport;
    const rate = Phaser.Math.Clamp((this.backdrop.displayWidth - width) / (this.level.width * TILE - width), 0, 1);
    this.backdrop.setScrollFactor(rate, 1).setX(screenX * (1 - rate));
  }

  private buildTerrain(): Phaser.Physics.Arcade.StaticGroup {
    const solids = this.physics.add.staticGroup();
    const ground = `ground-${this.levelIndex}`;
    const ledge = `ledge-${this.levelIndex}`;
    const depth = (ROWS - GROUND_ROW) * TILE;
    // Art is drawn as one tiled strip per span; the per-cell blocks only collide.
    const paint = (x: number, y: number, length: number, height: number, key: string): Phaser.GameObjects.TileSprite =>
      this.add.tileSprite(x * TILE, y, length * TILE, height, key).setOrigin(0).setTileScale(height / this.textures.get(key).getSourceImage().height);
    for (const [x, length] of this.level.ground) {
      paint(x, GROUND_ROW * TILE, length, depth, ground);
      for (let col = x; col < x + length; col++) {
        for (let row = GROUND_ROW; row < ROWS; row++) solids.create((col + 0.5) * TILE, (row + 0.5) * TILE, "block").setVisible(false);
      }
    }
    for (const [x, row, length] of this.level.ledges) {
      paint(x, row * TILE, length, LEDGE_ART_HEIGHT, ledge);
      for (let col = x; col < x + length; col++) {
        const tile = solids.create((col + 0.5) * TILE, row * TILE + 8, "ledge-body").setVisible(false) as ArcadeSprite;
        // One-way: the hero can jump up through ledges.
        const body = tile.body as Phaser.Physics.Arcade.StaticBody;
        body.checkCollision.down = body.checkCollision.left = body.checkCollision.right = false;
      }
    }
    if (BACKDROPS[this.levelIndex]!.caps) this.paintGapEdges(depth);
    this.movers = this.level.movers.map(([x, row, length, travel]) => {
      const mover = this.physics.add.sprite((x + length / 2) * TILE, row * TILE + 8, "ledge-body");
      mover.setVisible(false).setDisplaySize(length * TILE, 16).setImmovable(true).setDataEnabled();
      mover.data.set("art", paint(x, row * TILE, length, LEDGE_ART_HEIGHT, ledge));
      (mover.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      mover.data.set({ min: mover.x, max: mover.x + travel * TILE });
      return mover;
    });
    return solids;
  }

  /** Top corners of ground spans (not shared with a neighbour or the world edge) and of fixed ledges. */
  private climbEdges(): ClimbEdge[] {
    const groundTop = GROUND_ROW * TILE;
    const worldTiles = this.level.width;
    const covered = (tile: number): boolean => this.level.ground.some(([x, length]) => tile >= x && tile < x + length);
    const ground = this.level.ground.flatMap(([x, length]): ClimbEdge[] => [
      ...(x > 0 && !covered(x - 1) ? [{ x: x * TILE, y: groundTop, side: 1 as const }] : []),
      ...(x + length < worldTiles && !covered(x + length) ? [{ x: (x + length) * TILE, y: groundTop, side: -1 as const }] : []),
    ]);
    const ledges = this.level.ledges.flatMap(([x, row, length]): ClimbEdge[] => [
      { x: x * TILE, y: row * TILE, side: 1 },
      { x: (x + length) * TILE, y: row * TILE, side: -1 },
    ]);
    return [...ground, ...ledges];
  }

  /** Draws the painted wall faces at both sides of every gap, above the ground strip. */
  private paintGapEdges(depth: number): void {
    const spans = [...this.level.ground].sort(([a], [b]) => a - b);
    const edge = (kind: "start" | "end", x: number): void => {
      const cap = this.add.image(x, GROUND_ROW * TILE, `pit-${kind}-${this.levelIndex}`).setOrigin(kind === "start" ? 1 : 0, 0).setDepth(1);
      cap.setScale(depth / cap.height);
    };
    spans.slice(1).forEach(([start], index) => {
      const [previousStart, previousLength] = spans[index]!;
      edge("start", (previousStart + previousLength) * TILE);
      edge("end", start * TILE);
    });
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

  /** Shows the enemy's death pose where it stood, then fades it out. */
  private defeat(enemy: ArcadeSprite, row: number): void {
    this.burst(enemy, 0x9b8cff);
    enemy.disableBody(false, false);
    enemy.anims.stop();
    enemy.setFrame(row * ENEMY_SHEET.columns + POSE.die);
    this.tweens.add({ targets: enemy, alpha: 0, delay: 500, duration: 350, onComplete: () => enemy.setVisible(false) });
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
      const flag = this.physics.add.staticSprite(x * TILE, GROUND_ROW * TILE - 24 * PROP_SCALE, "flag").setTint(0x8899aa).setScale(PROP_SCALE).refreshBody();
      this.physics.add.overlap(this.hero, flag, () => {
        if (flag.tintTopLeft !== 0x6ee7b7) playEffect("checkpoint");
        flag.setTint(0x6ee7b7);
        this.spawn.set(Math.max(this.spawn.x, flag.x), GROUND_ROW * TILE - HERO_FOOT_OFFSET - 2);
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
    const kind = LEVEL_ENEMIES[this.levelIndex]!;
    const shooters = pickShooters(this.level.walkers.length);
    this.walkers = this.level.walkers.map(([x, row, patrol], index) => {
      const walker = this.physics.add.sprite(x * TILE, (row + 1) * TILE - (ENEMY_SHEET.frameHeight * kind.scale) / 2, ENEMY_SHEET.key, frameOf(kind, POSE.idle)).setScale(kind.scale);
      (walker.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setSize(kind.body.width, kind.body.height).setOffset((ENEMY_SHEET.frameWidth - kind.body.width) / 2, ENEMY_SHEET.frameHeight - kind.body.height);
      walker.play(`${kind.name}-walk`).setDataEnabled().setVelocityX(60);
      walker.data.set({ min: walker.x - patrol * TILE, max: walker.x + patrol * TILE, shot: shooters.has(index) ? kind.shotTint : null });
      this.physics.add.overlap(this.hero, walker, () => {
        if (this.starMs > 0) this.defeat(walker, kind.row);
        else if (this.isStomp(walker)) {
          this.defeat(walker, kind.row);
          this.hero.bounce();
        } else this.damage(false);
      });
      return walker;
    });
  }

  private buildGoal(): void {
    this.goal = this.physics.add.staticSprite((this.level.goalX + 0.5) * TILE, GROUND_ROW * TILE - 32 * PROP_SCALE, "door").setScale(PROP_SCALE).refreshBody();
    this.physics.add.overlap(this.hero, this.goal, () => this.win());
  }

  private buildBoss(tileX: number, solids: Phaser.Physics.Arcade.StaticGroup): void {
    this.bossHp = BOSS_HP;
    this.goal.disableBody(true, true);
    const { demon } = ENEMY_KINDS;
    const boss = this.physics.add.sprite(tileX * TILE, (GROUND_ROW - 3) * TILE, ENEMY_SHEET.key, frameOf(demon, POSE.idle)).setScale(demon.scale).play("demon-walk");
    (boss.body as Phaser.Physics.Arcade.Body).setSize(demon.body.width, demon.body.height).setOffset((ENEMY_SHEET.frameWidth - demon.body.width) / 2, ENEMY_SHEET.frameHeight - demon.body.height);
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
    const range = this.viewport.portrait ? BOSS_STORY_RANGE_PORTRAIT : BOSS_STORY_RANGE;
    if (Math.abs(this.hero.x - boss.x) < range) this.tell("boss");
    const distance = this.hero.x - boss.x;
    const speed = 60 + (BOSS_HP - this.bossHp) * 35;
    const stunned = this.time.now < this.bossSafeUntil;
    boss.setVelocityX(!stunned && !boss.getData("aiming") && Math.abs(distance) < range - 10 ? Math.sign(distance) * speed : 0).setFlipX(distance < 0);
    boss.setAlpha(stunned ? 0.5 : 1);
    if (stunned) {
      boss.anims.pause();
      boss.setFrame(frameOf(ENEMY_KINDS.demon, POSE.hurt));
    }
    else if (boss.anims.isPaused && !boss.getData("aiming")) boss.anims.resume();
    if (!stunned) tryMelee(this, boss, this.hero, frameOf(ENEMY_KINDS.demon, POSE.attack), () => this.damage(false));
    if (!stunned) tryShoot(this, boss, this.hero, ENEMY_KINDS.demon.shotTint, frameOf(ENEMY_KINDS.demon, POSE.attack), range, () => this.damage(false));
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
      this.defeat(boss, ENEMY_KINDS.demon.row);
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
