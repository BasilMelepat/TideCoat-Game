import { useCallback, useEffect, useRef, useState } from "react";
import { playEffect } from "../game/audio";
import { ENEMY_SHEET, POSE } from "../game/enemies";
import { NightSky } from "./NightSky";

const JUMP_MS = 900;
const ENEMY_PX_PER_S = 300;
const GAP_MS = { min: 1800, spread: 3200 } as const;

const SLIME_POSES = [POSE.idle, POSE.walk1, POSE.walk2];

const randomFramePosition = (): string => {
  const pose = SLIME_POSES[Math.floor(Math.random() * SLIME_POSES.length)]!;
  return `${(pose / (ENEMY_SHEET.columns - 1)) * 100}% 0%`;
};

type LoadState = "loading" | "ready" | "error";

const useImage = (source: string): LoadState => {
  const [state, setState] = useState<LoadState>("loading");
  useEffect(() => {
    const image = new Image();
    image.onload = () => setState("ready");
    image.onerror = () => setState("error");
    image.src = source;
    return () => {
      image.onload = image.onerror = null;
    };
  }, [source]);
  return state;
};

/** Animated night scene: the hero runs without stopping and hops the slimes that come at him. */
export const MenuHero = () => {
  const [jumping, setJumping] = useState(false);
  const image = useImage("/hero-menu.png");
  const sceneRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLButtonElement>(null);
  const enemyRef = useRef<HTMLSpanElement>(null);
  const landing = useRef<number>(undefined);

  const jump = useCallback(() => {
    // A jump already in the air is left to finish.
    if (landing.current !== undefined) return;
    setJumping(true);
    landing.current = window.setTimeout(() => {
      landing.current = undefined;
      setJumping(false);
    }, JUMP_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(landing.current), []);

  useEffect(() => {
    if (image !== "ready" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let spawnTimer: number;
    let jumpTimer: number;
    let run: Animation | undefined;

    const spawn = () => {
      const scene = sceneRef.current;
      const hero = heroRef.current;
      const enemy = enemyRef.current;
      if (!scene || !hero || !enemy || document.hidden) return schedule();

      // offsetLeft is the hero's centre because the button is shifted left by half its width.
      const from = scene.clientWidth - hero.offsetLeft + enemy.clientWidth;
      const to = -(hero.offsetLeft + enemy.clientWidth);
      const msFor = (distance: number) => (distance / ENEMY_PX_PER_S) * 1000;
      enemy.style.backgroundPosition = randomFramePosition();
      run = enemy.animate(
        [
          { transform: `translateX(${from}px)`, visibility: "visible" },
          { transform: `translateX(${to}px)`, visibility: "visible" },
        ],
        { duration: msFor(from - to), easing: "linear" },
      );
      // Take off so that the top of the arc lines up with the slime passing underneath.
      jumpTimer = window.setTimeout(jump, Math.max(0, msFor(from) - JUMP_MS / 2));
      run.onfinish = schedule;
    };
    const schedule = () => {
      spawnTimer = window.setTimeout(spawn, GAP_MS.min + Math.random() * GAP_MS.spread);
    };

    schedule();
    return () => {
      window.clearTimeout(spawnTimer);
      window.clearTimeout(jumpTimer);
      run?.cancel();
    };
  }, [image, jump]);

  return (
    <div ref={sceneRef} className={`scene ${jumping ? "pose-jump" : "pose-run"}`}>
      <NightSky />
      <div className="moon" />
      <div className="layer skyline-far" />
      <div className="layer skyline-near" />
      <div className="layer dock" />
      <span ref={enemyRef} className="menu-slime" aria-hidden="true" />
      {image === "ready" && (
        <button ref={heroRef} type="button" className="hero-button" aria-label="Make the hero jump" onClick={() => { playEffect("jump"); jump(); }}>
          <span className="hero-sprite" />
        </button>
      )}
      {image === "loading" && <p className="scene-note">Loading…</p>}
      {image === "error" && <p className="scene-note" role="alert">Character failed to load.</p>}
    </div>
  );
};
