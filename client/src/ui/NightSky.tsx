import type { CSSProperties } from "react";
import { COMET_INTERVAL_MS, createStars } from "../game/stars";

const STARS = createStars(90);

export const NightSky = () => (
  <div className="night-sky" aria-hidden="true">
    {STARS.map(({ x, y, radius, period, delay }, index) => (
      <span
        key={index}
        className="twinkle"
        style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: radius * 2, height: radius * 2, animationDuration: `${period}ms`, animationDelay: `-${delay}ms` }}
      />
    ))}
    <span className="comet" style={{ "--interval": `${COMET_INTERVAL_MS}ms` } as CSSProperties} />
  </div>
);
