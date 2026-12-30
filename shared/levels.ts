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
    walkers: [[18, 11, 2], [57, 11, 3], [66, 11, 2], [74, 11, 3]],
    shards: [...line(13, 9, 2), ...line(23, 5, 4), ...line(38, 8, 3), ...line(61, 8, 3), ...line(76, 8, 3)],
    hearts: [[66, 10]],
    stars: [[19, 8]],
    checkpoints: [47],
    goalX: 85,
  },
  {
    name: "Drowned Gate",
    width: 112,
    sky: [0x0f1e2e, 0x2f6b5d],
    ground: [[0, 20], [24, 16], [44, 12], [60, 10], [74, 14], [92, 20]],
    ledges: [[8, 9, 4], [28, 9, 3], [33, 6, 4], [47, 9, 3], [62, 9, 3], [66, 6, 4], [80, 9, 4], [96, 9, 3], [100, 6, 4]],
    movers: [[56, 11, 2, 2], [70, 11, 2, 2]],
    spikes: [[36, 2], [84, 3]],
    walkers: [[14, 11, 3], [30, 11, 4], [50, 11, 3], [78, 11, 4], [98, 11, 4]],
    shards: [...line(8, 8, 4), ...line(28, 8, 3), ...line(33, 5, 4), ...line(47, 8, 3), ...line(62, 8, 3), ...line(66, 5, 4), ...line(80, 8, 4), ...line(96, 8, 3), ...line(100, 5, 4)],
    hearts: [[48, 8]],
    stars: [[67, 5]],
    checkpoints: [46, 76],
    goalX: 108,
  },
  {
    name: "Ember Spire",
    width: 100,
    sky: [0x1a0b14, 0x7a2e2a],
    ground: [[0, 16], [20, 10], [34, 8], [46, 10], [60, 40]],
    ledges: [[8, 9, 3], [22, 9, 3], [26, 6, 3], [36, 9, 3], [48, 9, 3], [52, 6, 3]],
    movers: [[30, 11, 2, 2], [42, 11, 2, 2], [56, 11, 2, 2]],
    spikes: [[24, 2], [50, 2], [66, 2]],
    walkers: [[10, 11, 2], [24, 11, 3], [40, 11, 2], [52, 11, 3]],
    shards: [...line(8, 8, 3), ...line(22, 8, 3), ...line(26, 5, 3), ...line(36, 8, 3), ...line(48, 8, 3), ...line(52, 5, 3), ...line(64, 10, 3)],
    hearts: [[53, 5], [62, 10]],
    stars: [[27, 5]],
    checkpoints: [47, 62],
    goalX: 96,
    bossX: 84,
  },
];
