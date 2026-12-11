// Keeps the coach panel off what it must not cover (#1081): the countries glowing for the player to tap, and off the
// chips, banners and open cards that must not lie over its words. coachPlace.ts finds the place beside the piece a step
// explains; this asks it again with those boxes added to what stays uncovered, and when its answer still lies on one,
// looks over the whole clear area for the free spot nearest to where the panel would go. Plain geometry.
import { MIN_BESIDE, overlaps, placeCoach } from "./coachPlace.ts";
import type { Box, Place, Placing } from "./coachPlace.ts";

/** How far apart the spots tried lie, in px. */
const STEP = 8;

const inside = (a: Box, b: Box): boolean =>
  a.left >= b.left && a.top >= b.top && a.right <= b.right && a.bottom <= b.bottom;

/** The heights tried, tallest first: the whole panel, then shorter ones down to MIN_BESIDE, which scroll. */
function heightsFor(full: number): number[] {
  const steps = [full, 0.8 * full, 0.6 * full, 0.45 * full, MIN_BESIDE];
  return [...new Set(steps.map(Math.floor).filter((h) => h >= Math.min(MIN_BESIDE, full) && h <= full))];
}

/** The free spot nearest `anchor` for a panel `width` x `height`, or null. */
function scan(input: Placing, blocked: readonly Box[], height: number): { left: number; top: number } | null {
  const { area, width, target } = input;
  const anchor = target
    ? { x: (target.left + target.right) / 2, y: (target.top + target.bottom) / 2 }
    : { x: area.right, y: area.top };
  let best: { left: number; top: number; far: number } | null = null;
  // Placed beside the piece, so the nearest free spot to it wins; with no piece, the top right corner.
  for (let top = area.top; top + height <= area.bottom; top += STEP) {
    for (let left = area.left; left + width <= area.right; left += STEP) {
      const panel: Box = { left, top, right: left + width, bottom: top + height };
      if (!inside(panel, area) || blocked.some((b) => overlaps(panel, b)) || (target && overlaps(panel, target))) {
        continue;
      }
      const far = Math.hypot(left + width / 2 - anchor.x, top + height / 2 - anchor.y);
      if (best === null || far < best.far) best = { left, top, far };
    }
  }
  return best;
}

/** Whether the panel as `place` puts it lies on none of `blocked`. */
const clear = (input: Placing, place: Place, blocked: readonly Box[]): boolean => {
  const panel: Box = {
    left: place.left,
    top: place.top,
    right: place.left + input.width,
    bottom: place.top + place.height,
  };
  return !blocked.some((b) => overlaps(panel, b));
};

/**
 * Where the panel goes with `avoid` kept uncovered. Each entry of `avoid` is a list of boxes, strictest first (the
 * whole glowing countries, then only their middles): the first list for which a free place exists decides. With no
 * place free for any list, the place coachPlace.ts gives with nothing to avoid.
 */
export function placeClear(input: Placing, avoid: readonly (readonly Box[])[]): Place {
  for (const boxes of avoid) {
    if (boxes.length === 0) continue;
    const near = placeCoach({ ...input, keepOut: [...input.keepOut, ...boxes] });
    const full = Math.max(0, Math.min(input.height, input.area.bottom - input.area.top));
    // A sliver squeezed between the boxes is no place for words: it must be tall enough to read.
    const readable = near.height >= Math.min(full, MIN_BESIDE);
    if (readable && clear(input, near, boxes) && clear(input, near, input.keepOut)) return near;
    const blocked = [...input.keepOut, ...boxes];
    for (const height of heightsFor(full)) {
      const spot = scan(input, blocked, height);
      if (spot) return { left: spot.left, top: spot.top, height, beside: input.target !== null };
    }
  }
  return placeCoach(input);
}
