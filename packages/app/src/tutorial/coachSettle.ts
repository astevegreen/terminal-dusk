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

/** What `settle` asks of the screen on a moving frame: both are cheap box tests, never the free-spot search. */
export interface Nearby {
  /** Whether a spot lies clear of what is on the screen now. */
  fits: (place: Place) => boolean;
  /** A few fixed spots to move to when the kept one is covered (the corners of the free area). */
  fallbacks: () => readonly Place[];
}

/**
 * The place for the panel: `fixed` is what a drag leaves alone, `moving` what a drag moves. `search` runs only for a
 * panel never placed, when `fixed` changed, or when `moving` has held still for SETTLE_MS and differs from the search:
 * never on a moving frame. When something moves onto the kept spot meanwhile, the panel moves to the first of the
 * fixed `fallbacks` that is clear (a box test each), or stays where it is when none is.
 */
export function settle(
  last: Settling | undefined,
  fixed: string,
  moving: string,
  now: number,
  search: () => Place,
  near: Nearby = { fits: () => true, fallbacks: () => [] },
): Settling {
  const found = (changedAt: number): Settling => ({
    fixed,
    placedFor: moving,
    place: search(),
    seen: moving,
    changedAt,
  });
  if (last?.fixed !== fixed) return found(now);
  const changedAt = last.seen === moving ? last.changedAt : now;
  if (last.placedFor !== moving && now - changedAt >= SETTLE_MS) return found(changedAt);
  const clear = last.placedFor === moving || near.fits(last.place);
  const place = clear ? last.place : (near.fallbacks().find(near.fits) ?? last.place);
  return { ...last, place, seen: moving, changedAt };
}
