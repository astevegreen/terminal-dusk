// The sharper picture for a zoomed-in map (#878), as pure helpers: the Blue Marble picture is cut into a grid of tiles
// (scripts/world-map/build.mjs) that load only once the map is shown larger than the first picture's own pixels, and
// only the ones on the screen. SharpTiles.tsx holds the observers; the maths is here so tests can walk it.
import type { Rect, Size } from "./layout.ts";

/** The grid the build cuts the sharp picture into: this many tiles across and down. */
export const TILE_COLS = 4;
export const TILE_ROWS = 2;
/** The first picture's width in pixels (world/blueMarble.webp): the sharp tiles are for anything shown larger. */
export const FIRST_PICTURE_WIDTH = 2800;

/** One tile's place in layout units. `index` is row * TILE_COLS + col. */
export type TileRect = Rect & { index: number; col: number; row: number };

/** The tiles' rectangles, left to right, top to bottom, covering `size` exactly. */
export function tileRects(size: Size, cols = TILE_COLS, rows = TILE_ROWS): TileRect[] {
  const out: TileRect[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = Math.round((col * size.w) / cols);
      const y = Math.round((row * size.h) / rows);
      out.push({
        index: row * cols + col,
        col,
        row,
        x,
        y,
        w: Math.round(((col + 1) * size.w) / cols) - x,
        h: Math.round(((row + 1) * size.h) / rows) - y,
      });
    }
  return out;
}

/** Screen pixels of the device per layout unit: the drawing's width on the screen, over its layout width. */
export const densityOf = (drawnWidth: number, layoutWidth: number, pixelRatio: number): number =>
  layoutWidth <= 0 ? 0 : (drawnWidth / layoutWidth) * pixelRatio;

/** Whether the first picture would be shown larger than its own pixels at this density. */
export const needsSharp = (density: number, layoutWidth: number): boolean =>
  density > FIRST_PICTURE_WIDTH / layoutWidth;

/**
 * Which tiles to hold after a change: those wanted (on the screen, with the map zoomed in and a network) join the
 * ones already held, and a held tile is never let go, so a view moved back and forth does not fetch twice.
 */
export function tilesToHold(
  held: ReadonlySet<number>,
  visible: ReadonlySet<number>,
  zoomedIn: boolean,
  online: boolean,
): ReadonlySet<number> {
  if (!zoomedIn || !online) return held;
  const next = new Set(held);
  for (const i of visible) next.add(i);
  return next.size === held.size ? held : next;
}

/**
 * How long to wait before each new try of a tile whose file failed while the browser still said it was online (a
 * dropped connection, a server hiccup). After the last one the tile rests until the view changes again.
 */
export const RETRY_DELAYS_MS: readonly number[] = [1000, 3000, 9000];
