import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { LEVELS } from "../../../shared/levels";
import type { Run } from "../../../shared/rules";
import { bindAudio, playMusic } from "../game/audio";
import { AudioToggles } from "./AudioToggles";
import { AuthForm } from "./AuthForm";
import { loadSave, logout, recordRun, setSession, sync } from "../store";
import { Leaderboard } from "./Leaderboard";
import { LevelPreview } from "./LevelPreview";
import { MenuHero } from "./MenuHero";

const GameView = lazy(() => import("./GameView").then((module) => ({ default: module.GameView })));

type Screen = { name: "menu" } | { name: "scores" } | { name: "preview"; level: number } | { name: "play"; level: number; attempt: number };
type SyncState = "idle" | "syncing" | "offline";

export const App = () => {
  const [save, setSave] = useState(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: "menu" });
  const [syncState, setSyncState] = useState<SyncState>("idle");

  const runSync = useCallback(async () => {
    setSyncState("syncing");
    try {
      setSave(await sync());
      setSyncState("idle");
    } catch {
      setSyncState("offline");
    }
  }, []);

  useEffect(() => {
    void runSync();
    window.addEventListener("online", runSync);
    return () => window.removeEventListener("online", runSync);
  }, [runSync]);

  const handleWin = useCallback((run: Run) => {
    setSave(recordRun(run));
    void runSync();
  }, [runSync]);

  useEffect(bindAudio, []);
  const inGame = screen.name === "play";
  useEffect(() => (inGame ? undefined : playMusic("menu")), [inGame]);

  const handleLogout = () => {
    const unsynced = loadSave().pending.length;
    if (unsynced > 0 && !window.confirm(`${unsynced} unsynced run(s) will be lost. Log out?`)) return;
    setSave(logout());
    setSyncState("idle");
  };

  const play = (level: number, attempt = 0) => setScreen({ name: "play", level, attempt });

  if (screen.name === "play") {
    const { level, attempt } = screen;
    return (
      <Suspense fallback={<main className="screen">Loading…</main>}>
        <GameView
          key={`${level}-${attempt}`}
          level={level}
          onWin={handleWin}
          onExit={() => setScreen({ name: "menu" })}
          onRetry={() => play(level, attempt + 1)}
          onNext={() => setScreen({ name: "preview", level: level + 1 })}
        />
      </Suspense>
    );
  }
  if (screen.name === "preview") {
    const { level } = screen;
    return (
      <LevelPreview
        level={level}
        best={save.best[level]}
        locked={level > save.unlocked}
        onPlay={() => play(level)}
        onBack={() => setScreen({ name: "menu" })}
      />
    );
  }
  if (screen.name === "scores") return <Leaderboard onClose={() => setScreen({ name: "menu" })} />;

  return (
    <main className="menu">
      <section className="brand">
        <header className="scene-title">
          <h1>TideCoat</h1>
        </header>
        <MenuHero />
      </section>
      <section className="panel">
        {save.session ? (
          <div className="row">
            <p>{save.session.nickname}{syncState === "syncing" ? " · syncing…" : syncState === "offline" ? " · offline, saved locally" : ""}</p>
            <button onClick={handleLogout}>Log out</button>
          </div>
        ) : (
          <AuthForm
            onSession={(session) => {
              setSave(setSession(session));
              void runSync();
            }}
          />
        )}
        <div className="levels">
          {LEVELS.map(({ name }, index) => (
            <button key={name} className={index > save.unlocked ? "level locked" : "level"} onClick={() => setScreen({ name: "preview", level: index })}>
              <strong>{index + 1}. {name}</strong>
              <small>{index > save.unlocked ? "Locked" : `Best ${save.best[index] ?? "—"}`}</small>
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={() => setScreen({ name: "scores" })}>Leaderboard</button>
          <AudioToggles />
        </div>
        <footer>
          <small>Developed by HasBas Games · v{__APP_VERSION__}</small>
        </footer>
      </section>
    </main>
  );
};
