import { useEffect, useState } from "react";
import { playEffect } from "../game/audio";
import { NightSky } from "./NightSky";

export type Pose = "idle" | "walk" | "run" | "jump";

const ROUTINE: readonly [pose: Pose, duration: number][] = [
  ["idle", 2600],
  ["walk", 2600],
  ["run", 2400],
  ["jump", 900],
];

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

/** Animated dusk scene: the hero idles, walks, runs and jumps; tapping forces a jump. */
export const MenuHero = () => {
  const [step, setStep] = useState(0);
  const image = useImage("/hero-menu.png");
  const [pose, duration] = ROUTINE[step]!;

  useEffect(() => {
    if (image !== "ready") return;
    const timer = window.setTimeout(() => setStep((current) => (current + 1) % ROUTINE.length), duration);
    return () => window.clearTimeout(timer);
  }, [step, duration, image]);

  const jump = () => {
    playEffect("jump");
    setStep(ROUTINE.findIndex(([name]) => name === "jump"));
  };

  return (
    <div className={`scene pose-${pose}`}>
      <NightSky />
      <div className="moon" />
      <div className="layer skyline-far" />
      <div className="layer skyline-near" />
      <div className="layer dock" />
      {image === "ready" && <button type="button" className="hero-button" aria-label="Make the hero jump" onClick={jump}><span className="hero-sprite" /></button>}
      {image === "loading" && <p className="scene-note">Loading…</p>}
      {image === "error" && <p className="scene-note" role="alert">Character failed to load.</p>}
    </div>
  );
};
