// Places the coach panel only when the screen holds still (audit F5). The free-spot search in coachAvoid.ts tries a spot
// every 8 px and takes 12 to 80 ms a frame on a phone, so while the map is dragged or zoomed (the glowing countries and
// the piece move every frame) the panel keeps its last spot, and is placed again once the boxes have stayed put for
// SETTLE_MS. A change in what is not dragged (the panel's own size, the bars, the screen turning) is placed at once.
import type { Place } from "./coachPlace.ts";

/** How long the moving boxes must stay put before the panel is placed again, in ms. */
export const SETTLE_MS = 120;

export interface Settling {
  /** What the place was last searched for. */
  fixed: string;
  /** The moving boxes the place was searched for. */
  placedFor: string;
  place: Place;
  /** The moving boxes as of the last frame, and when they last changed. */
  seen: string;
  changedAt: number;
}

/**
 * The place for the panel: `fixed` is what a drag leaves alone, `moving` what a drag moves. `search` runs only for a
 * panel never placed, when `fixed` changed, when the last spot no longer `fits` (something moved onto it), or when
 * `moving` has held still for SETTLE_MS and differs from the search.
 */
export function settle(
  last: Settling | undefined,
  fixed: string,
  moving: string,
  now: number,
  search: () => Place,
  fits: (place: Place) => boolean = () => true,
): Settling {
  if (!last || last.fixed !== fixed) {
    return { fixed, placedFor: moving, place: search(), seen: moving, changedAt: now };
  }
  const changedAt = last.seen === moving ? last.changedAt : now;
  if (last.placedFor !== moving && !fits(last.place)) {
    return { fixed, placedFor: moving, place: search(), seen: moving, changedAt };
  }
  if (last.placedFor !== moving && now - changedAt >= SETTLE_MS) {
    return { fixed, placedFor: moving, place: search(), seen: moving, changedAt };
  }
  return { ...last, seen: moving, changedAt };
}
