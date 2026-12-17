import { LEVELS } from "./levels.js";

export const MAX_HEARTS = 3;
export const MIN_RUN_MS = 8_000;

export interface Run {
  level: number;
  shards: number;
  hearts: number;
  timeMs: number;
}

export const computeScore = ({ shards, hearts, timeMs }: Run): number =>
  shards * 100 + hearts * 500 + Math.max(0, 300 - Math.floor(timeMs / 1000)) * 10;

export const isPlausibleRun = ({ level, shards, hearts, timeMs }: Run): boolean => {
  const definition = LEVELS[level];
  return (
    definition !== undefined &&
    shards >= 0 &&
    shards <= definition.shards.length &&
    hearts >= 1 &&
    hearts <= MAX_HEARTS &&
    timeMs >= MIN_RUN_MS
  );
};
