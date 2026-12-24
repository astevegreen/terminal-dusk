// Plaques wherever they fit, badges where they would overlap (#772; docs/architecture.md, Decision 6 as the owner
// changed it on 29 Nov 2026). Pure maths on screen pixels, asked only when the view settles (mapControl.ts): every
// country shows its full plaque when no two plaques on screen would overlap, and otherwise every country shows a
// small badge. A badge's tap target is larger than the badge, so two targets may overlap; a tap there goes to the
// badge whose centre is nearer. A region's name button hides when the map is drawn too small to tap it.
import type { View } from "./fitTransform.ts";
import type { Point, Rect, Size } from "./layout.ts";
import { overlaps } from "./layout.ts";

/** How a country is drawn: its full plaque, or a small badge of net influence. */
export type MarkerForm = "plaque" | "badge";

/** A country's plaque on screen, in CSS px: 60x44 on a phone (62x36 on a large screen; drawnMap.css). */
export const PLAQUE: Size = { w: 60, h: 44 };
/** A plaque on a large screen, 1200 px wide and up (largeScreen.ts). */
export const PLAQUE_LARGE: Size = { w: 62, h: 36 };
/** A country's badge, in CSS px, at scale 1 (mapTheme.css `--map-badge-w`, `--map-badge-h`). */
export const BADGE: Size = { w: 26, h: 17 };
/** The space "Whole map" leaves round its countries, past half a plaque, in screen px. */
export const FRAME_MARGIN = 8;

/** What "Whole map" leaves on each side of its countries for a plaque of `plaque`: half of it and the margin. */
export const framePad = (plaque: Size): Size => ({ w: plaque.w / 2 + FRAME_MARGIN, h: plaque.h / 2 + FRAME_MARGIN });
/** The smallest tap target (.claude/rules/app.md); a badge's target is a square this wide around its centre. */
export const TAP = 44;
/** A badge's tap target: a TAP-sized square. */
const BADGE_TARGET: Size = { w: TAP, h: TAP };
/** Rounding slack when a side lands on exactly TAP px. */
const TAP_SLACK = 1e-9;

/**
 * Whether every region's name button (its whole rectangle, drawn at `scale`) is at least TAP px each way on screen
 * (#772). One answer for all of them, so the names hide or show together; true with no regions.
 */
export const regionsTappable = (regions: readonly Rect[], scale: number): boolean =>
  regions.every((r) => r.w * scale >= TAP - TAP_SLACK && r.h * scale >= TAP - TAP_SLACK);

/** Where the layout point `p` is drawn on screen in `view`. */
export const onScreen = (view: View, p: Point): Point => ({
  x: p.x * view.scale + view.x,
  y: p.y * view.scale + view.y,
});

/** The box of `size` centred on `p`. */
const boxAt = (p: Point, size: Size): Rect => ({ x: p.x - size.w / 2, y: p.y - size.h / 2, w: size.w, h: size.h });

/**
 * Plaques when the plaques of the countries on screen (centres in screen px, in the map area of `screen`) would not
 * overlap one another; badges otherwise. A plaque wholly off the map area does not count.
 */
export function markerForm(centres: readonly Point[], plaque: Size, screen: Size): MarkerForm {
  const area: Rect = { x: 0, y: 0, w: screen.w, h: screen.h };
  const shown = centres.map((c) => boxAt(c, plaque)).filter((box) => overlaps(box, area));
  for (let i = 0; i < shown.length; i++)
    for (let j = i + 1; j < shown.length; j++) if (overlaps(shown[i]!, shown[j]!)) return "badge";
  return "plaque";
}

/**
 * How much larger the countries' boxes are drawn where there is room for it, largest first (owner, 24 Dec 2026). A badge
 * stays a badge: larger still, it would be nearly a plaque that says less.
 */
const GROWTHS: Record<MarkerForm, readonly number[]> = { plaque: [1.5, 1.25], badge: [1.25] };
/** The space grown boxes keep between each other, as a part of a box's height: room for a glowing country's ring. */
const GROWN_GAP = 0.22;

/**
 * How many times its size each country's box (of `size`, drawn as `form`) is drawn at `scale`: the largest growth that
 * keeps the closest two of all the `countries` (layout points) clear of each other; 1 when there is no such room,
 * or no two countries to tell it by. It
 * hangs on the zoom alone, never on which countries are on screen, so a drag never changes the boxes.
 */
export function boxGrowth(countries: readonly Point[], form: MarkerForm, size: Size, scale: number): number {
  if (countries.length < 2) return 1;
  const gap = size.h * GROWN_GAP;
  const fits = (by: number): boolean => {
    const boxes = countries.map((p) =>
      boxAt({ x: p.x * scale, y: p.y * scale }, { w: size.w * by + gap, h: size.h * by + gap }),
    );
    return boxes.every((box, i) => boxes.slice(i + 1).every((other) => !overlaps(box, other)));
  };
  return GROWTHS[form].find(fits) ?? 1;
}

/**
 * The marker a tap at `at` goes to: of the markers whose tap target (`target`, centred on the marker; a 44 px square
 * for a badge) holds the tap, the one whose centre is nearest; the first in order on a tie. Undefined when the tap is
 * on none.
 */
export function nearestTarget<K>(
  centres: ReadonlyMap<K, Point>,
  at: Point,
  target: Size = BADGE_TARGET,
): K | undefined {
  let best: K | undefined;
  let bestDistance = Infinity;
  for (const [key, centre] of centres) {
    const dx = Math.abs(at.x - centre.x);
    const dy = Math.abs(at.y - centre.y);
    if (dx > target.w / 2 || dy > target.h / 2) continue;
    const distance = Math.hypot(dx, dy);
    if (distance < bestDistance) {
      best = key;
      bestDistance = distance;
    }
  }
  return best;
}
