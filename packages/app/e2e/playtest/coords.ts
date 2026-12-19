// The tester may see a smaller copy of the screen than the game draws, which cuts vision tokens roughly by the area
// ratio; its clicks are mapped back. The game lays out at the desktop size of playwright.config.ts.

export type Size = { width: number; height: number };

export const VIEWPORT: Size = { width: 1280, height: 800 };
/** Full size by default: the map's country names are small. */
export const DEFAULT_IMG_WIDTH = 1280;
export const MIN_IMG_WIDTH = 320;

/** The size of the image the tester sees: full size when the width is missing, bad or not smaller. */
export function modelViewport(rawWidth: unknown, viewport: Size = VIEWPORT): Size {
  const w = Number(rawWidth ?? DEFAULT_IMG_WIDTH);
  const width = Number.isFinite(w) && w > 0 && w < viewport.width ? Math.round(w) : viewport.width;
  return { width, height: Math.round((width * viewport.height) / viewport.width) };
}

/** Maps a point from one screen size to another, rounded and kept on the screen. */
export function scaleClick(x: unknown, y: unknown, from: Size, to: Size): { x: number; y: number } {
  const clamp = (v: number, size: number): number => Math.max(0, Math.min(size - 1, Math.round(v)));
  return {
    x: clamp((Number(x) * to.width) / from.width, to.width),
    y: clamp((Number(y) * to.height) / from.height, to.height),
  };
}
