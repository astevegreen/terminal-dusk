// The drawn map's layout (L2, #465): where each region, country and home box sits, in whole numbers in a fixed
// space the map is drawn at, before it is scaled to fit the screen. Presentation data kept in the app, keyed by id
// (docs/architecture.md, Decision 4): never in the scenario, so it never reaches the game state or the ruleset hash.
import type { CountryId, GameMap, RegionId, Side } from "@terminal-dusk/engine";

export type Size = { w: number; h: number };
export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

export type MapLayout = {
  /** The whole drawing's size, in layout units (CSS px before scaling). */
  size: Size;
  /** One rectangle per region. */
  regions: Readonly<Record<RegionId, Rect>>;
  /** The centre of each country's marker. */
  countries: Readonly<Record<CountryId, Point>>;
  /** The centre of each side's home box marker. */
  homes: Readonly<Record<Side, Point>>;
  /** Short names for markers; a country left out shows `shortName` of its full name. */
  short: Readonly<Record<CountryId, string>>;
  /** Short names for the regions' labels on the whole map (#773); a region left out shows its full name. */
  regionShort?: Readonly<Record<RegionId, string>>;
  /** The centre of each region's label (#773); a region left out has it in the band at its rectangle's top. */
  labels?: Readonly<Record<RegionId, Point>>;
  /** Each country's true place on a real-geography map (L3, #479); a marker away from it gets a leader line. */
  places?: Readonly<Record<CountryId, Point>>;
  /** The real-geography map's picture, country shapes and borders, drawn under the markers. */
  art?: WorldArt;
};

/** The real-geography map's artwork (L3, #479), all in layout units: presentation data, never in the game state. */
export type WorldArt = {
  /** The bundled picture's URL, drawn at the layout's size. Absent while `pictureLoading` has not arrived. */
  picture?: string;
  /** The picture's URL, still on its way (its own chunk, off the first download); WorldPicture draws it on arrival. */
  pictureLoading?: Promise<string>;
  /** The sharper picture for a zoomed-in map (#878): URLs of a 4 by 2 grid of tiles, row by row; loaded on demand. */
  tiles?: readonly string[];
  /** The credit the picture's source asks for, shown with the map. */
  credit: string;
  /** One SVG path per country of the map, which its region's tint fills. */
  shapes: Readonly<Record<CountryId, string>>;
  /** The land borders between countries, as one SVG path. */
  borders: string;
};

/** A line from a marker's centre to its country's true place, when the place is not under the marker. */
export type Leader = { country: CountryId; from: Point; to: Point };

/** The longest a leader line may be, in layout units, so every marker stays near its place. */
export const LEADER_MAX = 180;

/** Every marker's size, country or home box, in layout units. */
export const MARKER: Size = { w: 92, h: 48 };
/** The band at the top of each region rectangle that holds the region's name; no marker sits in it. */
export const LABEL_BAND = 26;
/**
 * The size labelPlaces.test.ts plans a region's label at, in CSS px (#773): it keeps its size at every zoom
 * (regionLabels.css), so the test places it where it is largest in layout units, on the phone's whole map. It is a
 * planning size, not a measure: at 844x390 a label is 37.4 px tall with its name on two lines and 23 px with one
 * (#905), and regionLabels.e2e.ts checks the real boxes. LABEL is the largest, a name on two lines; labelSize gives
 * a region its own.
 */
export const LABEL: Size = { w: 108, h: 37.4 };
/**
 * A label whose name fits one line, at 844x390, as wide as its standing's line can be in a game: one side holding
 * every battleground (three pips) and the other present (one), each with one-digit points (a six-region region scores
 * at most 8). That is 93.8 px wide in this PC's fonts and about 100 on CI's Linux ones (1.066 times as wide), planned
 * at 106 (about 6% over the widest) so it holds in every font regionLabels.e2e.ts runs with. The name alone was 74 and
 * 79.3, planned at 84, until turn 1 started with standings to show (#1073).
 */
export const LABEL_ONE_LINE: Size = { w: 106, h: 23 };
/** The longest name that stays on one line at the 9em width of regionLabels.css. */
export const ONE_LINE_MAX = 10;

/** The size a region's label is planned at: one line for a short name, two for a long one that wraps. */
export const labelSize = (name: string): Size => (name.length <= ONE_LINE_MAX ? LABEL_ONE_LINE : LABEL);
/** The room autoLayout leaves under each region's name band for its label, in layout units (L8, #488). */
export const LABEL_ROOM: Size = { w: 220, h: 44 };
/** The longest name a marker shows. */
export const SHORT_MAX = 9;

/** A name cut to fit a marker: as it is when short enough, otherwise its first letters and a full stop. */
export function shortName(name: string): string {
  return name.length <= SHORT_MAX ? name : `${name.slice(0, SHORT_MAX - 1)}.`;
}

/** The rectangle a marker centred on `p` covers. */
export const markerBox = (p: Point): Rect => ({
  x: p.x - MARKER.w / 2,
  y: p.y - MARKER.h / 2,
  w: MARKER.w,
  h: MARKER.h,
});

/** The centre of `region`'s label (#773): the layout's place for it, else in the band at its rectangle's top. */
export function labelAt(layout: MapLayout, region: RegionId): Point {
  const at = layout.labels?.[region];
  if (at !== undefined) return at;
  const rect = layout.regions[region]!;
  return { x: rect.x + rect.w / 2, y: rect.y + LABEL_BAND / 2 };
}

/** The whole drawing as a rectangle. */
export const wholeRect = (layout: MapLayout): Rect => ({ x: 0, y: 0, w: layout.size.w, h: layout.size.h });

/** Whether `inner` lies wholly inside `outer` (touching the edge counts as inside). */
export function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

/** Whether two rectangles share any area (touching edges do not). */
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** The part of a region's rectangle under its name band, where its markers sit. */
export const markerArea = (rect: Rect): Rect => ({
  x: rect.x,
  y: rect.y + LABEL_BAND,
  w: rect.w,
  h: rect.h - LABEL_BAND,
});

/** A rectangle grown by `by` on every side. */
export const grow = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  w: rect.w + 2 * by,
  h: rect.h + 2 * by,
});

/** Each pair of neighbouring countries once, in the map's order: [a, b] where a comes first in the map's list. */
export function neighbourPairs(map: GameMap): [CountryId, CountryId][] {
  const order = new Map(map.countries.map((c, i) => [c.id, i]));
  const pairs: [CountryId, CountryId][] = [];
  for (const country of map.countries) {
    const at = order.get(country.id) ?? 0;
    for (const next of country.neighbours) {
      const other = order.get(next);
      if (other !== undefined && other > at) pairs.push([country.id, next]);
    }
  }
  return pairs;
}

/** Whether `layout` places every region and every country of `map`. */
export function covers(layout: MapLayout, map: GameMap): boolean {
  return (
    map.regions.every((r) => Object.hasOwn(layout.regions, r.id)) &&
    map.countries.every((c) => Object.hasOwn(layout.countries, c.id))
  );
}

/** The smallest rectangle around every country's centre and both home boxes: what "Whole map" frames (#772). */
export function markerExtent(layout: MapLayout): Rect {
  const homes = Object.values(layout.homes).map(markerBox);
  const xs = [...Object.values(layout.countries).map((p) => p.x), ...homes.flatMap((b) => [b.x, b.x + b.w])];
  const ys = [...Object.values(layout.countries).map((p) => p.y), ...homes.flatMap((b) => [b.y, b.y + b.h])];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/**
 * The box around the centres of `region`'s countries, at least a marker's size around its own centre: what a badge's
 * tap on the whole map frames to zoom into its region (#772). Undefined when none of its countries is drawn.
 */
export function regionExtent(
  layout: MapLayout,
  countries: readonly Pick<GameMap["countries"][number], "id" | "region">[],
  region: RegionId,
): Rect | undefined {
  const centres = countries.filter((c) => c.region === region).flatMap((c) => layout.countries[c.id] ?? []);
  if (centres.length === 0) return undefined;
  const [left, right] = [Math.min(...centres.map((p) => p.x)), Math.max(...centres.map((p) => p.x))];
  const [top, bottom] = [Math.min(...centres.map((p) => p.y)), Math.max(...centres.map((p) => p.y))];
  const w = Math.max(right - left, MARKER.w);
  const h = Math.max(bottom - top, MARKER.h);
  return { x: (left + right - w) / 2, y: (top + bottom - h) / 2, w, h };
}

/** Whether point `p` lies inside or on the edge of `rect`. */
export const holds = (rect: Rect, p: Point): boolean =>
  p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;

/** A leader line for each country whose true place is not under its marker, in the order of `places`. */
export function leaderLines(layout: MapLayout): Leader[] {
  const leaders: Leader[] = [];
  for (const [country, to] of Object.entries(layout.places ?? {})) {
    const from = layout.countries[country];
    if (from !== undefined && !holds(markerBox(from), to)) leaders.push({ country, from, to });
  }
  return leaders;
}
