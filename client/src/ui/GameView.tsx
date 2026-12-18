import Phaser from "phaser";
import { useEffect, useState, type PointerEvent } from "react";
import { LEVELS, PHYSICS } from "../../../shared/levels";
import { computeScore, MAX_HEARTS, type Run } from "../../../shared/rules";
import { playMusic, type Track } from "../game/audio";
import { bindKeyboard, controls, releaseAll, type Control } from "../game/controls";
import { LevelScene, type SceneEvents } from "../game/LevelScene";
import { canvasSize, getViewport } from "../game/viewport";
import type { SceneId } from "../game/story";
import { AudioToggles } from "./AudioToggles";
import "../result.css";
import { DialogueBox } from "./DialogueBox";

type Status = "loading" | "playing" | "story" | "paused" | "won" | "lost" | "error";
type Hud = Parameters<SceneEvents["onHud"]>[0];

interface Props {
  level: number;
  onWin: (run: Run) => void;
  onExit: () => void;
  onRetry: () => void;
  onNext: () => void;
}

/** One star for clearing, one for keeping two hearts, one for every coin. */
const rating = ({ hearts, shards }: Run, totalCoins: number): number => 1 + Number(hearts >= 2) + Number(shards >= totalCoins);

const TouchButton = ({ control, label }: { control: Control; label: string }) => {
  const set = (pressed: boolean) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    // Release implicit capture so a thumb can slide between left and right.
    if (pressed) event.currentTarget.releasePointerCapture(event.pointerId);
    controls[control] = pressed;
  };
  return (
    <button
      className={`touch touch-${control}`}
      aria-label={control}
      onPointerDown={set(true)}
      onPointerEnter={(event) => event.buttons > 0 && set(true)(event)}
      onPointerUp={set(false)}
      onPointerLeave={set(false)}
      onPointerCancel={set(false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {label}
    </button>
  );
};

export const GameView = ({ level, onWin, onExit, onRetry, onNext }: Props) => {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [game, setGame] = useState<Phaser.Game | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [hud, setHud] = useState<Hud>({ hearts: MAX_HEARTS, shards: 0, bossHp: null });
  const [story, setStory] = useState<SceneId | null>(null);
  const [result, setResult] = useState<Run | null>(null);

  useEffect(() => {
    if (!host) return;
    const unbind = bindKeyboard();
    let viewport = getViewport(host);
    const scene = new LevelScene(level, {
      onReady: () => setStatus("playing"),
      onHud: setHud,
      onStory: (next) => {
        releaseAll();
        setStory(next);
        setStatus("story");
      },
      onWin: (run) => {
        setResult(run);
        setStatus("won");
        onWin(run);
      },
      onLose: () => setStatus("lost"),
      onError: () => setStatus("error"),
    }, viewport);
    const instance = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      ...canvasSize(viewport),
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: "arcade", arcade: { gravity: { x: 0, y: PHYSICS.gravity } } },
      scene,
    });
    setGame(instance);
    const observer = new ResizeObserver(() => {
      const next = getViewport(host);
      if (next.width === viewport.width && next.height === viewport.height) return;
      viewport = next;
      releaseAll();
      const size = canvasSize(next);
      instance.scale.setGameSize(size.width, size.height);
      scene.applyViewport(next);
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      unbind();
      instance.destroy(true);
    };
    // onWin is intentionally excluded: recreating the game on parent re-render would restart the level.
  }, [host, level]);

  useEffect(() => {
    const pause = () => {
      if (document.hidden && status === "playing") togglePause();
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  });

  const musicOn = status === "playing" || status === "story";
  useEffect(() => (musicOn ? playMusic(level as Track) : undefined), [musicOn, level]);

  const endStory = () => {
    releaseAll();
    game?.scene.resume("level");
    setStatus("playing");
  };

  const togglePause = () => {
    const paused = status === "paused";
    releaseAll();
    if (paused) game?.scene.resume("level");
    else game?.scene.pause("level");
    setStatus(paused ? "playing" : "paused");
  };

  useEffect(() => {
    if (status !== "playing" && status !== "paused") return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.code === "Escape" && !event.repeat) togglePause();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  });

  const definition = LEVELS[level]!;
  const isLast = level === LEVELS.length - 1;

  return (
    <main className="game">
      <div ref={setHost} className="canvas-host" />
      <header className="hud">
        <span aria-label={`${hud.hearts} hearts`}>{"♥".repeat(Math.max(0, hud.hearts))}</span>
        <span aria-label={`${hud.shards} of ${definition.shards.length} coins`}><i className="coin-icon" />{hud.shards}/{definition.shards.length}</span>
        {hud.bossHp !== null && <span>Warden {"●".repeat(hud.bossHp)}</span>}
        <div className="hud-actions">
          <AudioToggles />
          {(status === "playing" || status === "paused") && <button onClick={togglePause}>{status === "paused" ? "▶" : "Ⅱ"}</button>}
        </div>
      </header>
      {/* Always mounted so the canvas keeps its size when controls hide. */}
      <div className="deck">
        {status === "playing" && (
          <>
            <TouchButton control="left" label="◀" />
            <TouchButton control="right" label="▶" />
            <TouchButton control="jump" label="▲" />
          </>
        )}
      </div>
      {status === "story" && story && <DialogueBox key={story} scene={story} onDone={endStory} />}
      {status !== "playing" && status !== "story" && (
        <section className="overlay" role="dialog" aria-label={status}>
          <div className={`result-card result-${status}`}>
            {status === "loading" && <p>Loading…</p>}
            {status === "error" && <p role="alert">Failed to load the level.</p>}
            {status === "paused" && (
              <>
                <p className="result-level">{definition.name}</p>
                <h2>Paused</h2>
                <dl className="result-stats">
                  <div><dt>Coins</dt><dd>{hud.shards}/{definition.shards.length}</dd></div>
                  <div><dt>Hearts</dt><dd>{hud.hearts}/{MAX_HEARTS}</dd></div>
                </dl>
                <div className="pause-audio"><span>Audio</span><AudioToggles /></div>
              </>
            )}
            {status === "lost" && (
              <>
                <h2>Out of hearts</h2>
                <p className="result-sub">The ink pushed you back. Try again.</p>
              </>
            )}
            {status === "won" && result && (
              <>
                <p className="result-level">{definition.name}</p>
                <h2>{isLast ? "The tide is free" : "Level clear"}</h2>
                <div className="rating" aria-label={`${rating(result, definition.shards.length)} of 3 stars`}>
                  {[1, 2, 3].map((star) => (
                    <i key={star} className={star <= rating(result, definition.shards.length) ? "earned" : undefined} style={{ animationDelay: `${star * 180}ms` }} />
                  ))}
                </div>
                <p className="result-score">{computeScore(result)}</p>
                <dl className="result-stats">
                  <div><dt>Coins</dt><dd>{result.shards}/{definition.shards.length}</dd></div>
                  <div><dt>Hearts</dt><dd>{result.hearts}/{MAX_HEARTS}</dd></div>
                  <div><dt>Time</dt><dd>{(result.timeMs / 1000).toFixed(1)}s</dd></div>
                </dl>
              </>
            )}
            <div className="row">
              {status === "paused" && <button className="primary wide" onClick={togglePause}>Resume</button>}
              {status === "won" && !isLast && <button className="primary" onClick={onNext}>Next level</button>}
              {status !== "loading" && <button onClick={onRetry}>Restart</button>}
              <button onClick={onExit}>Menu</button>
            </div>
            {status === "paused" && <p className="pause-hint">Esc to resume</p>}
          </div>
        </section>
      )}
    </main>
  );
};
