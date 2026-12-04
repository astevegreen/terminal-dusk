// Where a country's details box opens (#772, #839): a pure function of boxes. The box is anchored at the country and
// opens beside its plaque (markers.css); this picks the side and the way it grows, and, when no plain choice keeps it
// whole inside the visible part of the map area, how far to move it and how tall it may be.
import type { CountryFacts } from "./countryFacts.ts";
import type { View } from "./fitTransform.ts";
import type { Rect, Size } from "./layout.ts";
import { onScreen } from "./markerForm.ts";

/** The details box's width on screen, in CSS px. */
export const DETAILS_W = 230;
/** The box's height before it is measured, in CSS px: about what it is drawn at on a phone. */
export const DETAILS_H_GUESS = 227;
/** The gap between the box and the country's plaque, in CSS px at 1280x800 (markers.css scales it, --ui-px). */
export const DETAILS_GAP = 8;

/**
 * Which way the box opens from its country: right of it unless that crosses the area's right edge; down from its top
 * half, up from its bottom half. `dx` and `dy` move it, in CSS px, when no side and direction keeps it whole; `maxH`
 * is its height when it is taller than the area, so it scrolls inside itself (absent otherwise).
 */
export type DetailsPlace = { side: "right" | "left"; grow: "down" | "up"; dx: number; dy: number; maxH?: number };

type Way = Pick<DetailsPlace, "side" | "grow">;

/** The box's rectangle for `way`, before any shift, at the country's place `c` on screen. */
function rectFor(c: { x: number; y: number }, way: Way, plaque: Size, box: Size, gap: number): Rect {
  const x = way.side === "right" ? c.x + plaque.w / 2 + gap : c.x - plaque.w / 2 - gap - box.w;
  const y = way.grow === "down" ? c.y - plaque.h / 2 : c.y + plaque.h / 2 - box.h;
  return { x, y, w: box.w, h: box.h };
}

const fits = (r: Rect, area: Rect): boolean =>
  r.x >= area.x && r.y >= area.y && r.x + r.w <= area.x + area.w && r.y + r.h <= area.y + area.h;
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, high));

/**
 * Where the box of size `box` opens beside the country at `facts` in `view`, with plaques of `plaque`, inside `area`:
 * the part of the map area that shows (below the thin banner or region header, above the card in play's tab, inside
 * its left and right edges). Up or down is chosen by which side of `split` (a y on screen) the country is on: the
 * middle of the map area without the tab, so the tab does not change where a box that fits opens (#839). The usual
 * choice goes first; the other way up or down is tried before the box is moved along the edge. (The other side is not
 * tried: the side is already the right one whenever either side has room across.) `gap` is the space between the
 * box and the plaque on screen now: DETAILS_GAP times the screen's scale. A box taller than `area` pins to
 * its top and gets a height to scroll inside.
 */
export function detailsPlace(
  facts: Pick<CountryFacts, "x" | "y">,
  view: View,
  plaque: Size,
  area: Rect,
  box: Size,
  split: number = area.y + area.h / 2,
  gap: number = DETAILS_GAP,
): DetailsPlace {
  const c = onScreen(view, facts);
  const rightFits = c.x + plaque.w / 2 + gap + box.w <= area.x + area.w;
  const leftFits = c.x - plaque.w / 2 - gap - box.w >= area.x;
  const side: Way["side"] = !rightFits && leftFits ? "left" : "right";
  const grow: Way["grow"] = c.y > split ? "up" : "down";
  const usual: Way = { side, grow };
  const other: Way = { side, grow: grow === "down" ? "up" : "down" };
  for (const way of [usual, other]) if (fits(rectFor(c, way, plaque, box, gap), area)) return { ...way, dx: 0, dy: 0 };

  // Neither fits whole: keep the usual way, shrink to the area when taller, and move along the edge to lie inside it.
  const h = Math.min(box.h, area.h);
  const r = rectFor(c, usual, plaque, { w: box.w, h }, gap);
  const dx = clamp(r.x, area.x, Math.max(area.x, area.x + area.w - box.w)) - r.x;
  const dy = clamp(r.y, area.y, area.y + area.h - h) - r.y;
  return { ...usual, dx, dy, ...(box.h > area.h ? { maxH: area.h } : {}) };
}
