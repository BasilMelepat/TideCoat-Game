import { useEffect, useState } from "react";
import { LEVELS } from "../../../shared/levels";
import { api, type LeaderboardEntry } from "../api";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; entries: LeaderboardEntry[] };

export const Leaderboard = ({ onClose }: { onClose: () => void }) => {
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

  return (
    <main className="screen">
      <h2>Leaderboard</h2>
      <div className="row">
        {LEVELS.map(({ name }, index) => (
          <button key={name} aria-pressed={index === level} onClick={() => setLevel(index)}>{name}</button>
        ))}
      </div>
      {state.status === "loading" && <p>Loading…</p>}
      {state.status === "error" && (
        <p role="alert">Unavailable. <button onClick={() => setAttempt((n) => n + 1)}>Retry</button></p>
      )}
      {state.status === "ready" && (state.entries.length === 0 ? <p>No scores yet.</p> : (
        <ol>
          {state.entries.map((entry, index) => (
            <li key={index}>{entry.nickname}: {entry.score} ({(entry.timeMs / 1000).toFixed(1)}s)</li>
          ))}
        </ol>
      ))}
      <button onClick={onClose}>Back</button>
    </main>
  );
};
