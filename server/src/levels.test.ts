import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUND_ROW, LEVELS, PHYSICS, TILE, type Level } from "../../shared/levels.js";

interface Surface {
  left: number;
  right: number;
  row: number;
}

const surfacesOf = ({ ground, ledges, movers }: Level): Surface[] => [
  ...ground.map(([x, length]) => ({ left: x, right: x + length, row: GROUND_ROW })),
  ...ledges.map(([x, row, length]) => ({ left: x, right: x + length, row })),
  ...movers.map(([x, row, length, travel]) => ({ left: x, right: x + length + travel, row })),
];

const maxRise = Math.floor(PHYSICS.jumpVelocity ** 2 / (2 * PHYSICS.gravity) / TILE);

const canJump = (from: Surface, to: Surface): boolean => {
  const rise = from.row - to.row;
  const gap = Math.max(to.left - from.right, from.left - to.right, 0);
  return rise <= maxRise && gap <= (rise >= maxRise ? 3 : 4);
};

for (const level of LEVELS) {
  test(`${level.name}: goal is reachable from start`, () => {
    const surfaces = surfacesOf(level);
    const visited = new Set<Surface>([surfaces[0]!]);
    for (const from of visited) surfaces.filter((to) => canJump(from, to)).forEach((to) => visited.add(to));
    assert.ok([...visited].some((s) => s.left <= level.goalX && s.right > level.goalX));
  });
}
