// A zoom to a region keeps that region's countries above the card in play's folded tab and the lasting chips
// (footRoom), but a neighbouring region's country drawn below them could still land under one (#1106). The chosen view
// is then panned, never zoomed, the shortest way that leaves no country's middle under either (Decision
// (architect) on #1106); the tab, the chips and the card stay where they are. Pure maths on the map area's px.
import type { View } from "./fitTransform.ts";
import type { Point, Rect, Size } from "./layout.ts";
import type { MapFrame } from "./mapControlTypes.ts";
import { boxGrowth, markerForm, onScreen, TAP } from "./markerForm.ts";
import { underNotes } from "./regionBeside.ts";
import type { Rooms } from "./regionBeside.ts";

export type FootClearing = {
  /** What the tab and the chips cover of the map area, in its px. */
  covers: readonly Rect[];
  /** Every country's centre, in layout units. */
  countries: readonly Point[];
  /** The zoomed region's countries, in layout units. */
  extent: Rect;
  /** Half a country's tap target at the view's zoom, in screen px. */
  half: Size;
  /** Half of what is drawn of a country there, its plaque or its smaller badge. */
  drawn: Size;
  /** The part of the map area between the header and the foot. */
  open: Rect;
  screen: Size;
  /** The view as the map would keep it (clampView). */
  clamp: (view: View) => View;
  /** False: a view that may not be taken for another reason. */
  allowed?: (view: View) => boolean;
};

/** The space a move leaves past what it clears, and the change in the region's reach that rounding may make, in px. */
const SPARE = 1;
const SLACK = 0.5;
/** Moving out of the tab can land a country in the chips, so a move is taken again, at most this often. */
const TRIES = 4;

/** A country whose middle, `at` on the screen, lies `under` a cover. */
type Covered = { at: Point; under: Rect };

const covered = (view: View, map: FootClearing): Covered[] =>
  map.countries.flatMap((country) => {
    const at = onScreen(view, country);
    if (at.x < 0 || at.x > map.screen.w || at.y < 0 || at.y > map.screen.h) return [];
    const under = map.covers.find((c) => at.x > c.x && at.x < c.x + c.w && at.y > c.y && at.y < c.y + c.h);
    return under === undefined ? [] : [{ at, under }];
  });

type Move = (country: Covered, map: FootClearing) => Point;

/** Up or right past the cover; down or left until the country's whole box is off the map area. */
const up: Move = ({ at, under }) => ({ x: 0, y: under.y - SPARE - at.y });
const down: Move = ({ at }, { screen, half }) => ({ x: 0, y: screen.h + half.h + SPARE - at.y });
const left: Move = ({ at }, { half }) => ({ x: -(at.x + half.w + SPARE), y: 0 });
const right: Move = ({ at, under }) => ({ x: under.x + under.w + SPARE - at.x, y: 0 });

/** The ways tried: one move, or one sideways as far as it helps and then one up or down. */
const WAYS: readonly (readonly Move[])[] = [
  [up],
  [down],
  [left],
  [right],
  [left, up],
  [right, up],
  [left, down],
  [right, down],
];

const length = (by: Point): number => Math.abs(by.x) + Math.abs(by.y);

/** `view` moved the `way` until no country is covered; undefined when the map's clamps stop it first. */
function moved(view: View, way: readonly Move[], map: FootClearing): View | undefined {
  let next = view;
  for (const move of way) {
    for (let n = 0; n < TRIES; n++) {
      const under = covered(next, map);
      if (under.length === 0) return next;
      const longer = (a: Point, b: Point): Point => (length(b) > length(a) ? b : a);
      const by = under.map((c) => move(c, map)).reduce(longer, { x: 0, y: 0 });
      const to = map.clamp({ scale: next.scale, x: next.x + by.x, y: next.y + by.y });
      if (to.x === next.x && to.y === next.y) break;
      next = to;
    }
  }
  return covered(next, map).length === 0 ? next : undefined;
}

/** How far the region's countries, with their tap targets, reach past each side of the open part. */
function reach(view: View, { extent, half, open }: FootClearing): number[] {
  const from = onScreen(view, extent);
  const to = onScreen(view, { x: extent.x + extent.w, y: extent.y + extent.h });
  return [
    open.x - (from.x - half.w),
    open.y - (from.y - half.h),
    to.x + half.w - (open.x + open.w),
    to.y + half.h - (open.y + open.h),
  ].map((past) => Math.max(0, past));
}

/** Whether the region, its countries taken as `half` wide and tall each way, reaches no further past in `next`. */
function keepsRegion(view: View, next: View, map: FootClearing, half: Size): boolean {
  const before = reach(view, { ...map, half });
  return reach(next, { ...map, half }).every((past, side) => past <= before[side]! + SLACK);
}

/**
 * `view` itself when no country's middle is under a cover; otherwise the shortest of the ways (up, down, left, right,
 * or sideways and then up or down) that clears them all without the region's tap targets reaching further past the
 * header, the foot or a side. Where every way does (a phone, whose tap targets are larger than its badges), the
 * shortest that keeps what is drawn of the region's countries from doing so; `view` when none does either.
 */
export function clearOfFoot(view: View, map: FootClearing): View {
  if (covered(view, map).length === 0) return view;
  const travel = (next: View): number => length({ x: next.x - view.x, y: next.y - view.y });
  const moves = WAYS.map((way) => moved(view, way, map))
    .filter((next): next is View => next !== undefined && map.allowed?.(next) !== false)
    .sort((a, b) => travel(a) - travel(b));
  const keeping = (half: Size): View | undefined => moves.find((next) => keepsRegion(view, next, map, half));
  return keeping(map.half) ?? keeping(map.drawn) ?? view;
}

/** What the map knows of a region zoom: the region, the frame, a plaque's size, the screen and the rooms kept. */
export type RegionZoom = {
  extent: Rect;
  frame: MapFrame | undefined;
  plaque: Size;
  badge: Size;
  screen: Size;
  rooms: Rooms & { foot: number };
  clamp: (view: View) => View;
};

/** A region zoom's chosen `view`, cleared of the folded tab and the chips (mapControl.ts). */
export function clearedZoom(view: View, zoom: RegionZoom): View {
  const { extent, frame, plaque, badge, screen, rooms, clamp } = zoom;
  const covers = frame?.footCovers?.() ?? [];
  if (frame === undefined || covers.length === 0) return view;
  const centres = frame.countries.map((country) => onScreen(view, country));
  const form = markerForm(centres, plaque, screen);
  const box = form === "plaque" ? plaque : badge;
  const by = boxGrowth(frame.countries, form, box, view.scale);
  const target = form === "plaque" ? { w: box.w * by, h: box.h * by } : { w: TAP, h: TAP };
  const wasUnderNotes = underNotes(extent, view, screen, rooms);
  return clearOfFoot(view, {
    covers,
    countries: frame.countries,
    extent,
    half: { w: Math.max(TAP, target.w) / 2, h: Math.max(TAP, target.h) / 2 },
    drawn: { w: (box.w * by) / 2, h: (box.h * by) / 2 },
    open: { x: 0, y: rooms.bare, w: screen.w, h: screen.h - rooms.bare - rooms.foot },
    screen,
    clamp,
    allowed: (next) => wasUnderNotes || !underNotes(extent, next, screen, rooms),
  });
}
