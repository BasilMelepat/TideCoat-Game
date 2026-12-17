import type Phaser from "phaser";
import { TILE } from "../../../shared/levels";

type Painter = (graphics: Phaser.GameObjects.Graphics) => void;

const TEXTURES: Record<string, [width: number, height: number, paint: Painter]> = {
  ground: [TILE, TILE, (g) => {
    g.fillStyle(0x3b3452).fillRect(0, 0, TILE, TILE);
    g.fillStyle(0x2c2740).fillRect(2, 12, 13, 8).fillRect(18, 22, 12, 8);
    g.fillStyle(0x58b39a).fillRect(0, 0, TILE, 6);
  }],
  soil: [TILE, TILE, (g) => {
    g.fillStyle(0x3b3452).fillRect(0, 0, TILE, TILE);
    g.fillStyle(0x2c2740).fillRect(4, 4, 12, 8).fillRect(17, 19, 13, 8);
  }],
  ledge: [TILE, 16, (g) => {
    g.fillStyle(0x8a5a44).fillRect(0, 0, TILE, 16);
    g.fillStyle(0xc4895f).fillRect(0, 0, TILE, 4);
    g.fillStyle(0x5c3a2e).fillRect(15, 4, 2, 12);
  }],
  spike: [TILE, 16, (g) => {
    g.fillStyle(0xd9e2ec).fillTriangle(0, 16, 8, 0, 16, 16).fillTriangle(16, 16, 24, 0, 32, 16);
  }],
  shard: [18, 22, (g) => {
    g.fillStyle(0xffd166).fillTriangle(9, 0, 18, 11, 0, 11).fillTriangle(0, 11, 18, 11, 9, 22);
    g.fillStyle(0xfff3c4).fillTriangle(9, 4, 12, 11, 6, 11);
  }],
  blot: [30, 24, (g) => {
    g.fillStyle(0x1b1530).fillEllipse(15, 14, 30, 20);
    g.fillStyle(0xff6b8a).fillCircle(10, 12, 3).fillCircle(20, 12, 3);
  }],
  warden: [80, 72, (g) => {
    g.fillStyle(0x1b1530).fillEllipse(40, 44, 80, 56).fillTriangle(10, 30, 18, 0, 34, 24).fillTriangle(70, 30, 62, 0, 46, 24);
    g.fillStyle(0xff6b8a).fillCircle(28, 38, 7).fillCircle(52, 38, 7);
    g.fillStyle(0xffffff).fillTriangle(30, 56, 36, 66, 42, 56).fillTriangle(42, 56, 48, 66, 54, 56);
  }],
  flag: [20, 48, (g) => {
    g.fillStyle(0xd9e2ec).fillRect(0, 0, 3, 48);
    g.fillStyle(0xffffff).fillTriangle(3, 2, 20, 10, 3, 18);
  }],
  door: [44, 64, (g) => {
    g.fillStyle(0xffd166).fillRoundedRect(0, 0, 44, 64, { tl: 22, tr: 22, bl: 0, br: 0 });
    g.fillStyle(0x16223f).fillRoundedRect(6, 6, 32, 58, { tl: 16, tr: 16, bl: 0, br: 0 });
  }],
};

export const createTextures = (scene: Phaser.Scene): void => {
  const graphics = scene.make.graphics({}, false);
  for (const [key, [width, height, paint]] of Object.entries(TEXTURES)) {
    if (scene.textures.exists(key)) continue;
    paint(graphics.clear());
    graphics.generateTexture(key, width, height);
  }
  graphics.destroy();
};
