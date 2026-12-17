export const TILE = 32;
export const ROWS = 16;
export const GROUND_ROW = 12;

export const PHYSICS = { gravity: 1500, jumpVelocity: 560, maxSpeed: 220 } as const;

type Span = readonly [x: number, length: number];
type Ledge = readonly [x: number, row: number, length: number];
type Mover = readonly [x: number, row: number, length: number, travel: number];
type Point = readonly [x: number, row: number];
type Walker = readonly [x: number, row: number, patrol: number];

export interface Level {
  name: string;
  width: number;
  sky: readonly [top: number, bottom: number];
  ground: readonly Span[];
  ledges: readonly Ledge[];
  movers: readonly Mover[];
  spikes: readonly Span[];
  walkers: readonly Walker[];
  /** Lantern coins; the key is kept so queued runs and the API stay compatible. */
  shards: readonly Point[];
  hearts: readonly Point[];
  stars: readonly Point[];
  checkpoints: readonly number[];
  goalX: number;
  bossX?: number;
}

const line = (x: number, row: number, count: number): Point[] =>
  Array.from({ length: count }, (_, index) => [x + index, row]);

export const LEVELS: readonly Level[] = [
  {
    name: "Lantern Harbor",
    width: 100,
    sky: [0x16223f, 0x3f6f86],
    ground: [[0, 22], [25, 18], [46, 14], [64, 36]],
    ledges: [[12, 9, 4], [30, 9, 4], [36, 6, 4], [52, 9, 3], [72, 9, 4], [79, 6, 5]],
    movers: [],
    spikes: [[55, 2]],
    walkers: [[17, 11, 3], [32, 11, 5], [68, 11, 4], [86, 11, 5]],
    shards: [...line(12, 8, 4), ...line(23, 9, 2), ...line(36, 5, 4), ...line(43, 9, 3), ...line(79, 5, 5)],
    hearts: [[53, 8]],
    stars: [[73, 8]],
    checkpoints: [47],
    goalX: 96,
  },
  {
    name: "Slate Rooftops",
    width: 120,
    sky: [0x2a1b3d, 0xb4596a],
    ground: [[0, 14], [18, 8], [30, 10], [50, 12], [66, 6], [86, 10], [100, 20]],
    ledges: [[9, 9, 3], [21, 9, 3], [34, 9, 4], [56, 9, 3], [60, 6, 4], [76, 9, 3], [105, 9, 4]],
    movers: [[40, 11, 3, 6], [72, 11, 3, 3], [80, 11, 3, 2]],
    spikes: [[35, 2], [56, 3], [106, 2]],
    walkers: [[22, 11, 3], [60, 11, 1], [92, 11, 3], [112, 11, 4]],
    shards: [...line(15, 9, 2), ...line(34, 8, 4), ...line(43, 9, 4), ...line(60, 5, 4), ...line(76, 8, 3), ...line(105, 8, 4)],
    hearts: [[57, 8]],
    stars: [[22, 8]],
    checkpoints: [51, 87],
    goalX: 116,
  },
  {
    name: "Tide Clocktower",
    width: 90,
    sky: [0x0d0f24, 0x34406b],
    ground: [[0, 12], [16, 8], [28, 6], [46, 44]],
    ledges: [[18, 9, 3], [23, 6, 4], [38, 9, 3], [61, 9, 3], [76, 9, 3]],
    movers: [[35, 11, 3, 5]],
    spikes: [[20, 2], [50, 2]],
    walkers: [[18, 11, 2], [57, 11, 3]],
    shards: [...line(13, 9, 2), ...line(23, 5, 4), ...line(38, 8, 3), ...line(61, 8, 3), ...line(76, 8, 3)],
    hearts: [[66, 10]],
    stars: [[19, 8]],
    checkpoints: [47],
    goalX: 85,
    bossX: 72,
  },
];
