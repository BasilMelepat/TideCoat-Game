import Phaser from "phaser";

export const ENEMY_SHEET = { key: "enemies", url: "/enemies.webp", columns: 6, rows: 6, frameWidth: 208, frameHeight: 128 } as const;

/** Column of each pose within an enemy's row. */
export const POSE = { idle: 0, walk1: 1, walk2: 2, attack: 3, hurt: 4, die: 5 } as const;

export interface EnemyKind {
  name: string;
  /** Sheet row. */
  row: number;
  scale: number;
  /** Hit box in frame pixels, centred and resting on the frame bottom. */
  body: { width: number; height: number };
  shotTint: number;
}

export const ENEMY_KINDS = {
  slime: { name: "slime", row: 0, scale: 0.7, body: { width: 80, height: 54 }, shotTint: 0xa6ff5c },
  goblin: { name: "goblin", row: 1, scale: 0.6, body: { width: 56, height: 92 }, shotTint: 0xb87a3d },
  skeleton: { name: "skeleton", row: 2, scale: 0.62, body: { width: 52, height: 92 }, shotTint: 0xe8dcc0 },
  orc: { name: "orc", row: 3, scale: 0.65, body: { width: 96, height: 98 }, shotTint: 0xcfd6dd },
  ghost: { name: "ghost", row: 4, scale: 0.65, body: { width: 58, height: 76 }, shotTint: 0x6ec8ff },
  demon: { name: "demon", row: 5, scale: 1, body: { width: 100, height: 100 }, shotTint: 0xff7a2a },
} as const satisfies Record<string, EnemyKind>;

/** Enemy of each level, indexed like LEVELS. */
export const LEVEL_ENEMIES: readonly EnemyKind[] = [ENEMY_KINDS.slime, ENEMY_KINDS.goblin, ENEMY_KINDS.skeleton, ENEMY_KINDS.orc, ENEMY_KINDS.ghost];

export const frameOf = ({ row }: EnemyKind, pose: number): number => row * ENEMY_SHEET.columns + pose;

export const createEnemyAnimations = (scene: Phaser.Scene): void => {
  for (const kind of Object.values(ENEMY_KINDS)) {
    const key = `${kind.name}-walk`;
    if (scene.anims.exists(key)) continue;
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(ENEMY_SHEET.key, { frames: [frameOf(kind, POSE.walk1), frameOf(kind, POSE.walk2)] }), frameRate: 5, repeat: -1 });
  }
};

/** Indices of a third of the enemies, never the first, that shoot. */
export const pickShooters = (count: number): Set<number> =>
  new Set(Phaser.Utils.Array.Shuffle(Array.from({ length: Math.max(0, count - 1) }, (_, index) => index + 1)).slice(0, Math.ceil(count / 3)));
