export interface Viewport {
  /** Visible area in world units. */
  width: number;
  height: number;
  /** Canvas pixels per world unit; raised on phones so the enlarged view stays sharp. */
  zoom: number;
  portrait: boolean;
}

const LANDSCAPE_HEIGHT = 512;
const LANDSCAPE_WIDTH = { min: 640, max: 1400 } as const;
const DEFAULT_LANDSCAPE: Viewport = { width: 960, height: LANDSCAPE_HEIGHT, zoom: 1, portrait: false };
// Nine tiles across: large on a phone while a full jump still fits ahead of the hero.
const PORTRAIT_WIDTH = 288;
const PORTRAIT_ZOOM = 2;

export const getViewport = (host: HTMLElement): Viewport => {
  if (host.clientWidth === 0 || host.clientHeight === 0) return DEFAULT_LANDSCAPE;
  if (!window.matchMedia("(orientation: portrait)").matches) {
    // Height is fixed; width follows the screen so the view fills it instead of letterboxing.
    const width = Math.round((LANDSCAPE_HEIGHT * host.clientWidth) / host.clientHeight);
    return { ...DEFAULT_LANDSCAPE, width: Math.min(LANDSCAPE_WIDTH.max, Math.max(LANDSCAPE_WIDTH.min, width)) };
  }
  const height = Math.round((PORTRAIT_WIDTH * host.clientHeight) / host.clientWidth);
  return { width: PORTRAIT_WIDTH, height: Math.min(640, Math.max(PORTRAIT_WIDTH, height)), zoom: PORTRAIT_ZOOM, portrait: true };
};

export const canvasSize = ({ width, height, zoom }: Viewport) => ({ width: width * zoom, height: height * zoom });
