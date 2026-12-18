import { useEffect, useState } from "react";
import { LEVELS } from "../../../shared/levels";
import { api, type LeaderboardEntry } from "../api";
import { NightSky } from "./NightSky";
import "../leaderboard.css";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; entries: LeaderboardEntry[] };
type Ranked = LeaderboardEntry & { rank: number; isPlayer: boolean };

const PODIUM_SIZE = 3;
const seconds = (timeMs: number): string => `${(timeMs / 1000).toFixed(1)}s`;

const Podium = ({ entries }: { entries: Ranked[] }) => (
  <ol className="podium">
    {entries.map(({ rank, nickname, score, timeMs, isPlayer }) => (
      <li key={rank} className={`place place-${rank}${isPlayer ? " is-player" : ""}`}>
        <span className="medal">{rank}</span>
        <strong>{nickname}</strong>
        <b>{score}</b>
        <small>{seconds(timeMs)}</small>
      </li>
    ))}
  </ol>
);

const Ranks = ({ entries }: { entries: Ranked[] }) => (
  <ol className="ranks" start={PODIUM_SIZE + 1}>
    {entries.map(({ rank, nickname, score, timeMs, isPlayer }) => (
      <li key={rank} className={isPlayer ? "is-player" : undefined}>
        <span className="rank">{rank}</span>
        <span className="name">{nickname}</span>
        <small>{seconds(timeMs)}</small>
        <b>{score}</b>
      </li>
    ))}
  </ol>
);

const Scores = ({ entries, player }: { entries: LeaderboardEntry[]; player?: string }) => {
  if (entries.length === 0) return <p className="board-note">No scores yet. Finish this level to claim first place.</p>;
  const ranked = entries.map((entry, index) => ({ ...entry, rank: index + 1, isPlayer: entry.nickname.toLowerCase() === player?.toLowerCase() }));
  return (
    <>
      <Podium entries={ranked.slice(0, PODIUM_SIZE)} />
      {ranked.length > PODIUM_SIZE && <Ranks entries={ranked.slice(PODIUM_SIZE)} />}
    </>
  );
};

export const Leaderboard = ({ player, onClose }: { player?: string; onClose: () => void }) => {
  const [level, setLevel] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let stale = false;
    setState({ status: "loading" });
    api
      .leaderboard(level)
      .then(({ entries }) => !stale && setState({ status: "ready", entries }))
      .catch(() => !stale && setState({ status: "error" }));
    return () => {
      stale = true;
    };
  }, [level, attempt]);

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => event.code === "Escape" && onClose();
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [onClose]);

  return (
    <main className="leaderboard">
      <NightSky />
      <header>
        <button type="button" className="back" onClick={onClose} aria-label="Back to menu">◀</button>
        <h2>Leaderboard</h2>
      </header>
      <nav aria-label="Level">
        {LEVELS.map(({ name }, index) => (
          <button key={name} type="button" aria-pressed={index === level} style={{ backgroundImage: `url("/bg/${index + 1}-back.webp")` }} onClick={() => setLevel(index)}>
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <section className="board" aria-live="polite">
        {state.status === "loading" && <p className="board-note">Loading…</p>}
        {state.status === "error" && (
          <p className="board-note" role="alert">
            Scores are unavailable. <button type="button" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
          </p>
        )}
        {state.status === "ready" && <Scores entries={state.entries} player={player} />}
      </section>
    </main>
  );
};
