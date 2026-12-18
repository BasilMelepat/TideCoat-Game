export interface Viewport {
  /** Visible area in world units. */
  width: number;
  height: number;
  /** Canvas pixels per world unit; raised on phones so the enlarged view stays sharp. */
  zoom: number;
  portrait: boolean;
}

const LANDSCAPE: Viewport = { width: 960, height: 512, zoom: 1, portrait: false };
// Nine tiles across: large on a phone while a full jump still fits ahead of the hero.
const PORTRAIT_WIDTH = 288;
const PORTRAIT_ZOOM = 2;

export const getViewport = (host: HTMLElement): Viewport => {
  if (!window.matchMedia("(orientation: portrait)").matches || host.clientWidth === 0) return LANDSCAPE;
  const height = Math.round((PORTRAIT_WIDTH * host.clientHeight) / host.clientWidth);
  return { width: PORTRAIT_WIDTH, height: Math.min(640, Math.max(PORTRAIT_WIDTH, height)), zoom: PORTRAIT_ZOOM, portrait: true };
};

export const canvasSize = ({ width, height, zoom }: Viewport) => ({ width: width * zoom, height: height * zoom });
