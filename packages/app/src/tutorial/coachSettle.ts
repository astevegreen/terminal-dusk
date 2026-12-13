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
  /** When a search last ran for a spot something moved onto, which limits the next such search. */
  searchedAt: number;
}

/**
 * The place for the panel: `fixed` is what a drag leaves alone, `moving` what a drag moves. `search` runs only for a
 * panel never placed, when `fixed` changed, when `moving` has held still for SETTLE_MS and differs from the search, or,
 * at most once every SETTLE_MS, when the last spot no longer `fits` (something moved onto it). A moving frame between
 * those keeps the last spot and runs no search, however long a drag lies over it.
 */
export function settle(
  last: Settling | undefined,
  fixed: string,
  moving: string,
  now: number,
  search: () => Place,
  fits: (place: Place) => boolean = () => true,
): Settling {
  const found = (changedAt: number, searchedAt: number): Settling => ({
    fixed,
    placedFor: moving,
    place: search(),
    seen: moving,
    changedAt,
    searchedAt,
  });
  if (last?.fixed !== fixed) return found(now, Number.NEGATIVE_INFINITY);
  const changedAt = last.seen === moving ? last.changedAt : now;
  if (last.placedFor !== moving) {
    if (now - changedAt >= SETTLE_MS) return found(changedAt, last.searchedAt);
    if (now - last.searchedAt >= SETTLE_MS && !fits(last.place)) return found(changedAt, now);
  }
  return { ...last, seen: moving, changedAt };
}
