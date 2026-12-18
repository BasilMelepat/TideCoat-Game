import Phaser from "phaser";

export const ENEMY_SHEET = { key: "enemies", url: "/enemies.webp", columns: 5, rows: 4, frameWidth: 144, frameHeight: 96 } as const;

/** Sheet frames that can shoot, mapped to their shot colour. */
const SHOT_TINTS: ReadonlyMap<number, number> = new Map([
  [0, 0xff9de2],
  [4, 0xa6ff5c],
  [10, 0xc9b3ff],
  [17, 0xff5a4a],
  [19, 0x6ea8ff],
]);

export interface EnemyKind {
  frame: number;
  shot: number | null;
}

const frames = Array.from({ length: ENEMY_SHEET.columns * ENEMY_SHEET.rows }, (_, frame) => frame);

/** A random, non-repeating cast: a third shoot, and the first enemy of a level never does. */
export const pickEnemies = (count: number): EnemyKind[] => {
  const shooters = Phaser.Utils.Array.Shuffle(frames.filter((frame) => SHOT_TINTS.has(frame)));
  const others = Phaser.Utils.Array.Shuffle(frames.filter((frame) => !SHOT_TINTS.has(frame)));
  const armed = new Set(Phaser.Utils.Array.Shuffle(Array.from({ length: count - 1 }, (_, i) => i + 1)).slice(0, Math.ceil(count / 3)));
  return Array.from({ length: count }, (_, index) => {
    const frame = (armed.has(index) ? shooters : others).pop()!;
    return { frame, shot: SHOT_TINTS.get(frame) ?? null };
  });
};
