import { LEVELS } from "../../../shared/levels";
import { LevelMap } from "./LevelMap";

const BRIEFS: readonly string[] = [
  "The lighthouse is dark. Cross the docks and learn the jumps before the ink spreads.",
  "Over the slate roofs, where the lifts still run. Watch the spikes beneath the ledges.",
  "The Ink Warden nests at the top of the tide. Stomp it three times to free the lantern.",
];

interface Props {
  level: number;
  best: number | undefined;
  locked: boolean;
  onPlay: () => void;
  onBack: () => void;
}

export const LevelPreview = ({ level, best, locked, onPlay, onBack }: Props) => {
  const { name, shards, walkers, bossX } = LEVELS[level]!;
  const stats = [
    ["Shards", shards.length],
    ["Enemies", walkers.length + (bossX === undefined ? 0 : 1)],
    ["Boss", bossX === undefined ? "None" : "Ink Warden"],
    ["Best", best ?? "—"],
  ] as const;

  return (
    <main className="preview">
      <header>
        <button onClick={onBack}>Back</button>
        <h2>{level + 1}. {name}</h2>
      </header>
      <div className="flyover">
        <LevelMap level={level} className="flyover-map" />
      </div>
      <LevelMap level={level} className="overview-map" />
      <footer>
        <div className="preview-info">
          <p>{BRIEFS[level]}</p>
          <dl>
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <button className="play" disabled={locked} onClick={onPlay} autoFocus={!locked}>
          {locked ? `Clear level ${level} to unlock` : "Play"}
        </button>
      </footer>
    </main>
  );
};
