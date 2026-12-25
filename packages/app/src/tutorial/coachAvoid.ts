// Keeps the coach panel off what it must not cover (#1081): the countries glowing for the player to tap, and off the
// chips, banners and open cards that must not lie over its words. coachPlace.ts finds the place beside the piece a step
// explains; this asks it again with those boxes added to what stays uncovered, and when its answer lies on one, cuts
// the words short or hides many countries, looks over the whole clear area for the best free spot. Its whole text comes
// first, then a place near the piece over few countries (playtest round 3). Plain geometry.
import { MIN_BESIDE, overlaps, placeCoach } from "./coachPlace.ts";
import type { Box, Place, Placing } from "./coachPlace.ts";

/** How far apart the spots tried lie, in px. */
const STEP = 8;
/** What covering one country costs, as px further from the piece: the panel goes that much further off to spare it. */
const COUNTRY_COST = 100;
/** The parts of the whole panel's height tried, tallest first; a shorter panel scrolls. */
const PARTS = [1, 0.9, 0.8, 0.7, 0.6, 0.5];

/** The heights tried, tallest first: the whole panel, then shorter ones down to MIN_BESIDE. */
function heightsFor(full: number): number[] {
  const steps = [...PARTS.map((part) => part * full), MIN_BESIDE];
  const kept = steps.map(Math.floor).filter((h) => h >= Math.floor(Math.min(MIN_BESIDE, full)) && h <= full);
  return [...new Set(kept)];
}

const panelAt = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

/** How good a spot is, least best: its distance from the piece (or the top right corner), and the countries under it. */
function costOf(panel: Box, { area, target }: Placing, countries: readonly Box[]): number {
  const x = target ? (target.left + target.right) / 2 : area.right;
  const y = target ? (target.top + target.bottom) / 2 : area.top;
  const far = Math.hypot((panel.left + panel.right) / 2 - x, (panel.top + panel.bottom) / 2 - y);
  return far + COUNTRY_COST * countries.filter((country) => overlaps(panel, country)).length;
}

type Spot = { left: number; top: number; cost: number };

/** The best spot for a panel `height` tall that lies on none of `blocked`, or null. */
function scan(input: Placing, blocked: readonly Box[], height: number, countries: readonly Box[]): Spot | null {
  const { area, width } = input;
  let best: Spot | null = null;
  for (let top = area.top; top + height <= area.bottom; top += STEP) {
    const inRow = blocked.filter((b) => b.top < top + height && b.bottom > top);
    for (let left = area.left; left + width <= area.right; left += STEP) {
      const panel = panelAt(left, top, width, height);
      const hit = inRow.find((b) => overlaps(panel, b));
      if (hit) {
        // No spot is free before the box ends, so go on from the last step that still meets it.
        left += Math.max(0, Math.ceil((hit.right - left) / STEP) - 1) * STEP;
        continue;
      }
      const cost = costOf(panel, input, countries);
      if (best === null || cost < best.cost) best = { left, top, cost };
    }
  }
  return best;
}

/** The tallest free place that lies on none of `boxes`, or null when not even a short panel fits. */
function tallest(input: Placing, boxes: readonly Box[], countries: readonly Box[]): Place | null {
  const keepOut = [...input.keepOut, ...boxes];
  const blocked = input.target ? [...keepOut, input.target] : keepOut;
  const full = Math.max(0, Math.min(input.height, input.area.bottom - input.area.top));
  const near = placeCoach({ ...input, keepOut });
  const nearPanel = panelAt(near.left, near.top, input.width, near.height);
  const nearFree = !blocked.some((b) => overlaps(nearPanel, b));
  const nearCost = costOf(nearPanel, input, countries);
  for (const height of heightsFor(full)) {
    const nearFits = nearFree && near.height >= height;
    if (nearFits && !countries.some((country) => overlaps(nearPanel, country))) return near;
    const spot = scan(input, blocked, height, countries);
    if (nearFits && (spot === null || nearCost <= spot.cost)) return near;
    if (spot) return { left: spot.left, top: spot.top, height, beside: input.target !== null };
  }
  return null;
}

/** What the panel keeps uncovered. */
export type Avoid = {
  /** Lists that differ only in how much of the countries they spare, most first: of these, the one that shows the most
   *  of the words wins, and the first of two that show as much. */
  spare: readonly (readonly Box[])[];
  /** What to keep off when none of those has a free place, strictest first: the first with one decides. */
  otherwise?: readonly (readonly Box[])[];
  /** What to keep off, strictest first, when an open card leaves no place clear of the piece too: these may lie on the
   *  piece, and are tried before any list that would leave the card out (#1106). */
  withoutPiece?: readonly (readonly Box[])[];
  /** Countries it had better not cover: as few as it can. */
  countries?: readonly Box[];
};

/** The place of the first list with a free one. */
function firstFree(input: Placing, lists: readonly (readonly Box[])[], countries: readonly Box[]): Place | null {
  for (const boxes of lists) {
    const place = tallest(input, boxes, countries);
    if (place) return place;
  }
  return null;
}

/** Where the panel goes; with no place free for any list, the place coachPlace.ts gives with nothing to avoid. */
export function placeClear(input: Placing, { spare, otherwise = [], withoutPiece = [], countries = [] }: Avoid): Place {
  const full = Math.max(0, Math.min(input.height, input.area.bottom - input.area.top));
  let best: Place | null = null;
  for (const boxes of spare) {
    const place = tallest(input, boxes, countries);
    if (place && (best === null || place.height > best.height)) best = place;
    if (best && best.height >= full) return best;
  }
  if (best) return best;
  return (
    firstFree(input, otherwise.slice(0, 1), countries) ??
    firstFree({ ...input, target: null }, withoutPiece, countries) ??
    firstFree(input, otherwise.slice(1), countries) ??
    placeCoach(input)
  );
}
