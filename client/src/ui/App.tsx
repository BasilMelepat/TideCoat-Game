import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties } from "react";
import { LEVELS } from "../../../shared/levels";
import type { Run } from "../../../shared/rules";
import { bindAudio, playMusic } from "../game/audio";
import { AudioToggles } from "./AudioToggles";
import { AuthForm } from "./AuthForm";
import { loadSave, logout, recordRun, setSession, sync } from "../store";
import { Leaderboard } from "./Leaderboard";
import { MenuHero } from "./MenuHero";

const GameView = lazy(() => import("./GameView").then((module) => ({ default: module.GameView })));

type Screen = { name: "menu" } | { name: "scores" } | { name: "play"; level: number; attempt: number };
const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;
const skyStyle = ([top, bottom]: readonly [number, number]): CSSProperties =>
  ({ "--sky-top": hex(top), "--sky-bottom": hex(bottom) }) as CSSProperties;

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
          onNext={() => play(level + 1)}
        />
      </Suspense>
    );
  }
  if (screen.name === "scores") return <Leaderboard player={save.session?.nickname} onClose={() => setScreen({ name: "menu" })} />;

  return (
    <main className="menu">
      <section className="brand">
        <header className="scene-title">
          <h1>TideCoat</h1>
        </header>
        <MenuHero />
      </section>
      <section className="panel">
        <div className="account">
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
        </div>
        <div className="levels">
          {LEVELS.map(({ name, sky }, index) => (
            <button key={name} className="level" style={skyStyle(sky)} disabled={index > save.unlocked} onClick={() => play(index)}>
              <span className="level-number" aria-hidden="true">{index + 1}</span>
              <strong>{name}</strong>
              <small>{index > save.unlocked ? "Locked" : `Best ${save.best[index] ?? "—"}`}</small>
            </button>
          ))}
        </div>
        <div className="row toolbar">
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
