// Where a zoom to a region puts it when the move's notes (#972) stand under the header: below them, when that leaves
// the region clear of them; otherwise below the header alone and left of the notes, so they cover none of it.
import { regionView } from "./fitTransform.ts";
import type { View } from "./fitTransform.ts";
import type { Rect, Size } from "./layout.ts";

/** What the zoom keeps clear: under the header and the notes, under the header alone, and from the right edge. */
export type Rooms = { room: number; bare: number; notes: number };

/** Whether `extent` (a region's countries), drawn as `view` on a screen of `size`, reaches under the move's notes. */
export function underNotes(extent: Rect, view: View, size: Size, rooms: Rooms): boolean {
  return (
    rooms.room > rooms.bare &&
    rooms.notes > 0 &&
    view.x + (extent.x + extent.w) * view.scale > size.w - rooms.notes &&
    view.y + extent.y * view.scale < rooms.room
  );
}

/**
 * `regionView` below the header and the notes, clamped by `clamp` as the map clamps every view. The map's top edge
 * can keep a region near it from going lower, and the zoom past `least` leaves a small room, so when that view still
 * puts the region under the notes (their `rooms.notes` wide at the right, `rooms.room` tall) the region is framed
 * below the header alone on the screen left of the notes.
 */
export function regionBeside(
  extent: Rect,
  size: Size,
  rooms: Rooms,
  pad: Size,
  zoom: { least: number; largest: number },
  clamp: (view: View) => View,
): View {
  const below = clamp(regionView(extent, size, rooms.room, pad, zoom.least, zoom.largest));
  if (!underNotes(extent, below, size, rooms)) return below;
  const beside = { w: size.w - rooms.notes, h: size.h };
  return clamp(regionView(extent, beside, rooms.bare, pad, zoom.least, zoom.largest));
}

/** The first of `views` that zooms in past `past` and is `clear` of the notes, else the first that zooms in. */
export function bestView(views: readonly View[], past: number, clear: (view: View) => boolean): View | undefined {
  const zooms = views.filter((view) => view.scale > past);
  return zooms.find(clear) ?? zooms[0];
}
