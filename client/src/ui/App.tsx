import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { LEVELS } from "../../../shared/levels";
import type { Run } from "../../../shared/rules";
import { api } from "../api";
import { bindAudio, playMusic } from "../game/audio";
import { AudioToggles } from "./AudioToggles";
import { loadSave, recordRun, setSession, sync } from "../store";
import { Leaderboard } from "./Leaderboard";

const GameView = lazy(() => import("./GameView").then((module) => ({ default: module.GameView })));

type Screen = { name: "menu" } | { name: "scores" } | { name: "play"; level: number; attempt: number };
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

  const [nickname, setNickname] = useState("");
  const [formState, setFormState] = useState<"idle" | "saving" | "error">("idle");

  const register = async (event: FormEvent) => {
    event.preventDefault();
    setFormState("saving");
    try {
      setSave(setSession(await api.register(nickname)));
      setFormState("idle");
      void runSync();
    } catch {
      setFormState("error");
    }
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
  if (screen.name === "scores") return <Leaderboard onClose={() => setScreen({ name: "menu" })} />;

  return (
    <main className="screen">
      <h1>Tidecoat</h1>
      {save.session ? (
        <p>{save.session.nickname}{syncState === "syncing" ? " · syncing…" : syncState === "offline" ? " · offline, saved locally" : ""}</p>
      ) : (
        <form className="row" onSubmit={register}>
          <input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="Nickname" aria-label="Nickname" minLength={2} maxLength={16} required />
          <button disabled={formState === "saving"}>{formState === "saving" ? "Saving…" : "Join leaderboard"}</button>
          {formState === "error" && <span role="alert">Could not register.</span>}
        </form>
      )}
      <div className="row">
        {LEVELS.map(({ name }, index) => (
          <button key={name} className="level" disabled={index > save.unlocked} onClick={() => play(index)}>
            <strong>{index + 1}. {name}</strong>
            <small>{index > save.unlocked ? "Locked" : `Best ${save.best[index] ?? "—"}`}</small>
          </button>
        ))}
      </div>
      <button onClick={() => setScreen({ name: "scores" })}>Leaderboard</button>
      <AudioToggles />
      <small>v{__APP_VERSION__}</small>
    </main>
  );
};
