export const COMET_INTERVAL_MS = 9000;
export const COMET_FLIGHT_MS = 1400;

export interface Star {
  /** Position as a fraction of the sky area. */
  x: number;
  y: number;
  radius: number;
  period: number;
  delay: number;
}

// Low-discrepancy sequence: evenly scattered and identical on every load.
const scatter = (index: number, step: number): number => (index * step) % 1;

export const createStars = (count: number): Star[] =>
  Array.from({ length: count }, (_, index) => ({
    x: scatter(index + 1, 0.754877666),
    y: scatter(index + 1, 0.569840296),
    radius: index % 7 === 0 ? 1.8 : index % 3 === 0 ? 1.3 : 0.9,
    period: 1600 + ((index * 370) % 2400),
    delay: (index * 530) % 3000,
  }));
