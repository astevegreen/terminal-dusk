// The order the region header's arrows step through the regions (#773), round the world from the Americas as the
// approved layout does, and which region a point of the drawing is on.
import type { GameMap, RegionId } from "@terminal-dusk/engine";
import type { MapLayout, Point, Rect } from "./layout.ts";

/** The map's regions in the order the arrows step through them: the layout's regions in the order it lists them. */
export function regionCycle(layout: MapLayout, map: GameMap): RegionId[] {
  const known = new Set(map.regions.map((r) => r.id));
  return Object.keys(layout.regions).filter((id) => known.has(id));
}

/**
 * The region `by` steps from `current` in `order`, wrapping round both ends; from no region (or one not in the
 * order), the first going forward and the last going back. Undefined on a map with no regions.
 */
export function stepRegion(
  order: readonly RegionId[],
  current: RegionId | undefined,
  by: 1 | -1,
): RegionId | undefined {
  const at = current === undefined ? -1 : order.indexOf(current);
  if (at === -1) return by === 1 ? order[0] : order.at(-1);
  return order[(at + by + order.length) % order.length];
}

/** How far `p` is outside `rect`: 0 inside it or on its edge. */
const outside = (rect: Rect, p: Point): number =>
  Math.hypot(Math.max(rect.x - p.x, 0, p.x - rect.x - rect.w), Math.max(rect.y - p.y, 0, p.y - rect.y - rect.h));

/** The id of the rectangle holding `p`, else of the nearest one; undefined without rectangles that have ids. */
export function nearestRegion(
  regions: readonly (Rect & { id?: RegionId | undefined })[],
  p: Point,
): RegionId | undefined {
  let best: { id: RegionId; away: number } | undefined;
  for (const rect of regions) {
    if (rect.id === undefined) continue;
    const away = outside(rect, p);
    if (best === undefined || away < best.away) best = { id: rect.id, away };
  }
  return best?.id;
}
