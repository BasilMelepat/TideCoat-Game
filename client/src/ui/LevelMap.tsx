import { GROUND_ROW, LEVELS, ROWS } from "../../../shared/levels";

const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

/** Level drawn from its definition, in tile units, so previews never drift from gameplay. */
export const LevelMap = ({ level, className }: { level: number; className?: string }) => {
  const { name, width, sky, ground, ledges, movers, spikes, walkers, shards, checkpoints, goalX, bossX } = LEVELS[level]!;
  const gradient = `sky-${level}-${className ?? "map"}`;

  return (
    <svg className={className} viewBox={`0 0 ${width} ${ROWS}`} role="img" aria-label={`Map of ${name}`}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hex(sky[0])} />
          <stop offset="1" stopColor={hex(sky[1])} />
        </linearGradient>
      </defs>
      <rect width={width} height={ROWS} fill={`url(#${gradient})`} />
      {ground.map(([x, length]) => (
        <g key={x}>
          <rect x={x} y={GROUND_ROW} width={length} height={ROWS - GROUND_ROW} fill="#3b3452" />
          <rect x={x} y={GROUND_ROW} width={length} height={0.25} fill="#58b39a" />
        </g>
      ))}
      {ledges.map(([x, row, length]) => <rect key={`${x}-${row}`} x={x} y={row} width={length} height={0.5} fill="#c4895f" />)}
      {movers.map(([x, row, length, travel]) => (
        <g key={`${x}-${row}`}>
          <line x1={x} y1={row + 0.25} x2={x + length + travel} y2={row + 0.25} stroke="#f4f1e8" strokeWidth={0.1} strokeDasharray="0.4" />
          <rect x={x} y={row} width={length} height={0.5} fill="#8fd3e8" />
        </g>
      ))}
      {spikes.flatMap(([x, length]) =>
        Array.from({ length }, (_, index) => (
          <path key={x + index} d={`M${x + index} ${GROUND_ROW}l.25-.5.25.5.25-.5.25.5z`} fill="#d9e2ec" />
        )),
      )}
      {walkers.map(([x, row]) => (
        <g key={`${x}-${row}`}>
          <ellipse cx={x} cy={row + 0.62} rx={0.5} ry={0.38} fill="#1b1530" />
          <circle cx={x - 0.17} cy={row + 0.55} r={0.1} fill="#ff6b8a" />
          <circle cx={x + 0.17} cy={row + 0.55} r={0.1} fill="#ff6b8a" />
        </g>
      ))}
      {shards.map(([x, row]) => <path key={`${x}-${row}`} d={`M${x + 0.5} ${row + 0.15}l.3.35-.3.35-.3-.35z`} fill="#ffd166" />)}
      {checkpoints.map((x) => <path key={x} d={`M${x} ${GROUND_ROW}v-1.5l.7.35-.7.35`} fill="#6ee7b7" stroke="#d9e2ec" strokeWidth={0.1} />)}
      <path d={`M${goalX - 0.2} ${GROUND_ROW}v-1.3a.7.7 0 0 1 1.4 0v1.3z`} fill="#16223f" stroke="#ffd166" strokeWidth={0.2} />
      {bossX !== undefined && (
        <g>
          <path d={`M${bossX - 1.2} ${GROUND_ROW}v-1.2l.2-1.2.8.8h.4l.8-.8.2 1.2v1.2z`} fill="#1b1530" />
          <circle cx={bossX - 0.4} cy={GROUND_ROW - 1} r={0.22} fill="#ff6b8a" />
          <circle cx={bossX + 0.4} cy={GROUND_ROW - 1} r={0.22} fill="#ff6b8a" />
        </g>
      )}
    </svg>
  );
};
