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
  coin: [24, 24, (g) => {
    g.fillStyle(0x9a5b12).fillCircle(12, 12, 12);
    g.fillStyle(0xffc93c).fillCircle(12, 11, 10);
    g.lineStyle(2, 0x9a5b12);
    for (const y of [8, 13]) g.beginPath().moveTo(6, y + 2).lineTo(9, y).lineTo(12, y + 2).lineTo(15, y).lineTo(18, y + 2).strokePath();
    g.fillStyle(0xfff3c4).fillCircle(8, 5, 2);
  }],
  heart: [24, 22, (g) => {
    g.fillStyle(0x8f1d3f).fillCircle(7, 7, 7).fillCircle(17, 7, 7).fillTriangle(0, 9, 24, 9, 12, 22);
    g.fillStyle(0xff5d7d).fillCircle(7, 7, 5).fillCircle(17, 7, 5).fillTriangle(3, 9, 21, 9, 12, 19);
    g.fillStyle(0xffd6de).fillCircle(6, 5, 2);
  }],
  star: [28, 28, (g) => {
    const points = Array.from({ length: 10 }, (_, index) => {
      const angle = (index * Math.PI) / 5 - Math.PI / 2;
      const radius = index % 2 === 0 ? 13 : 6;
      return { x: 14 + Math.cos(angle) * radius, y: 14 + Math.sin(angle) * radius };
    });
    g.fillStyle(0xfff3a6).fillPoints(points, true);
    g.lineStyle(2, 0xc77d14).strokePoints(points, true);
  }],
  spark: [8, 8, (g) => {
    g.fillStyle(0xffffff).fillCircle(4, 4, 4);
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
