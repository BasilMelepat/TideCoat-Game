import type Phaser from "phaser";

const WIDTH = 80;
const HEIGHT = 68;
const FRAMES = 4;

type Mood = "gloomy" | "angry";
type Paint = (context: CanvasRenderingContext2D, frame: number) => void;

const outline = (context: CanvasRenderingContext2D, fill: string): void => {
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = "#0b0a18";
  context.lineWidth = 3;
  context.stroke();
};

const dot = (context: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string): void => {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
};

const paintIdle = (mood: Mood): Paint => (context, frame) => {
  const squash = [0, 2, 4, 2][frame]!;
  const top = 14 + squash;
  const spread = squash / 2;

  context.beginPath();
  context.moveTo(6 - spread, 64);
  context.bezierCurveTo(2 - spread, 56, 13, 54, 15, 46);
  context.bezierCurveTo(17, top + 8, 22, top + 4, 25, top + 2);
  context.lineTo(23, top - 11);
  context.lineTo(35, top - 1);
  context.quadraticCurveTo(40, top - 3, 46, top - 1);
  context.lineTo(58, top - 11);
  context.lineTo(56, top + 3);
  context.bezierCurveTo(63, top + 9, 64, 36, 66, 46);
  context.bezierCurveTo(68, 54, 79 + spread, 56, 74 + spread, 64);
  context.quadraticCurveTo(40, 69, 6 - spread, 64);
  outline(context, mood === "angry" ? "#2b2148" : "#4a4668");

  context.strokeStyle = "#ffffffaa";
  context.lineWidth = 4;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(22, top + 26);
  context.quadraticCurveTo(23, top + 13, 30, top + 7);
  context.stroke();

  const eyeY = top + 19;
  for (const [x, lean] of [[31, 1], [51, -1]] as const) {
    context.beginPath();
    // Slanted lids: drooping outwards reads as gloomy, inwards as angry.
    const tilt = (mood === "angry" ? -4 : 4) * lean;
    context.moveTo(x - 6, eyeY + tilt / 2);
    context.lineTo(x + 6, eyeY - tilt / 2);
    context.quadraticCurveTo(x, eyeY + 9, x - 6, eyeY + tilt / 2);
    outline(context, "#ff6b8a");
  }

  context.beginPath();
  context.moveTo(30, eyeY + 16);
  context.quadraticCurveTo(35, eyeY + 9, 40, eyeY + 14);
  context.quadraticCurveTo(46, eyeY + 9, 51, eyeY + 16);
  context.strokeStyle = "#0b0a18";
  context.lineWidth = 3;
  context.stroke();
};

const paintSplat: Paint = (context, frame) => {
  const height = [30, 22, 14, 7][frame]!;
  context.beginPath();
  context.moveTo(8, 64);
  for (let index = 0; index <= 6; index++) {
    const x = 12 + index * 9.5;
    context.quadraticCurveTo(x - 5, 62 - (index % 2 ? height * 1.5 : height * 0.4), x, 62 - height * 0.5);
  }
  context.quadraticCurveTo(76, 56, 72, 64);
  context.quadraticCurveTo(40, 69, 8, 64);
  outline(context, "#4a4668");

  const reach = 16 + frame * 8;
  for (const angle of [3.4, 4.1, 4.7, 5.4, 6]) {
    dot(context, 40 + Math.cos(angle) * reach, 56 + Math.sin(angle) * reach, 4.5 - frame, "#4a4668");
  }
};

export const createSlimeAnimations = (scene: Phaser.Scene): void => {
  const sets: [key: string, paint: Paint, frameRate: number, repeat: number][] = [
    ["blot-idle", paintIdle("gloomy"), 8, -1],
    ["warden-idle", paintIdle("angry"), 7, -1],
    ["blot-splat", paintSplat, 12, 0],
  ];
  for (const [key, paint, frameRate, repeat] of sets) {
    const frames = Array.from({ length: FRAMES }, (_, frame) => {
      const textureKey = `${key}-${frame}`;
      if (!scene.textures.exists(textureKey)) {
        const texture = scene.textures.createCanvas(textureKey, WIDTH, HEIGHT);
        if (!texture) throw new Error(`Could not create texture ${textureKey}`);
        paint(texture.context, frame);
        texture.refresh();
      }
      return { key: textureKey };
    });
    if (!scene.anims.exists(key)) scene.anims.create({ key, frames, frameRate, repeat });
  }
};
