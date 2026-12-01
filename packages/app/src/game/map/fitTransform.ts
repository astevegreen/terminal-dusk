// The drawn map's view (L2, #465): how far it is zoomed and moved, as one CSS transform on its one wrapper
// (docs/architecture.md, Decision 6). Pure maths only; mapControl.ts writes the result through a ref.
// A view maps a layout point p to the screen point p * scale + (x, y), with the transform origin at the top left.
import type { Point, Rect, Size } from "./layout.ts";

export type View = { scale: number; x: number; y: number };
/**
 * The drawing's size and the screen area it is shown in; with a `header`, a view zoomed in further than `past` keeps
 * the drawing below the top `room` px, which the region header covers (#773), and may lift it `foot` px further up
 * than the screen's bottom, which the card in play's folded tab covers (#775).
 */
export type Bounds = { content: Size; viewport: Size; header?: { room: number; past: number; foot?: number } };

/** How far past "the whole map fits" the map may zoom in. */
export const MAX_ZOOM = 4;
const IDENTITY: View = { scale: 1, x: 0, y: 0 };

/** The view that shows all of `rect` as large as it fits on a screen of `size`, centred. */
export function fitTransform(rect: Rect, size: Size): View {
  if (rect.w <= 0 || rect.h <= 0 || size.w <= 0 || size.h <= 0) return IDENTITY;
  const scale = Math.min(size.w / rect.w, size.h / rect.h);
  return {
    scale,
    x: (size.w - rect.w * scale) / 2 - rect.x * scale,
    y: (size.h - rect.h * scale) / 2 - rect.y * scale,
  };
}

/**
 * "Whole map" (#772): the view that shows `extent` (the countries and home boxes, in layout units) as large as fits
 * on a screen of `size`, centred, leaving `pad` screen px (half a plaque and a margin) on each side so every plaque
 * drawn at a centre on the edge of `extent` stays on the screen, and no larger than `largest`, still centred (a
 * region's countries framed as a badge's tap zooms into them). The caller still clamps it.
 */
export function frameExtent(extent: Rect, size: Size, pad: Size, largest = Infinity): View {
  const room = { w: size.w - 2 * pad.w, h: size.h - 2 * pad.h };
  if (extent.w <= 0 || extent.h <= 0 || room.w <= 0 || room.h <= 0) return fitTransform(extent, size);
  const scale = Math.min(room.w / extent.w, room.h / extent.h, largest);
  return {
    scale,
    x: size.w / 2 - (extent.x + extent.w / 2) * scale,
    y: size.h / 2 - (extent.y + extent.h / 2) * scale,
  };
}

/**
 * The view that zooms to a region (#772, #773): `extent` (its countries) framed with `pad` on the part of the screen
 * below the header's `room`, between the scales `least` and `largest`, and never starting higher than `pad` below
 * that room, so no country at its top goes under the header. The caller still clamps it.
 */
export function regionView(extent: Rect, size: Size, room: number, pad: Size, least: number, largest: number): View {
  const open = { w: size.w, h: size.h - room };
  const scale = Math.min(largest, Math.max(least, frameExtent(extent, open, pad, largest).scale));
  return {
    scale,
    x: size.w / 2 - (extent.x + extent.w / 2) * scale,
    y: Math.max(room + open.h / 2 - (extent.y + extent.h / 2) * scale, room + pad.h - extent.y * scale),
  };
}

/** `view`, worked out for a screen `room` px shorter, moved down below a header of that height. */
export const below = (view: View, room: number): View => ({ ...view, y: view.y + room });

/** A view as the CSS transform that draws it. */
export const transformCss = (view: View): string => `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;

/** The smallest zoom: the whole map fits on the screen. */
export const minScale = (bounds: Bounds): number =>
  fitTransform({ x: 0, y: 0, ...bounds.content }, bounds.viewport).scale;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** One direction's move: a map larger than the screen always covers it; a smaller one stays wholly on it. */
function clampMove(move: number, drawn: number, screen: number): number {
  const room = screen - drawn;
  return clamp(move, Math.min(0, room), Math.max(0, room));
}

/** How much of the screen's top the header covers at `scale`. */
const topAt = (scale: number, bounds: Bounds): number =>
  bounds.header !== undefined && scale > bounds.header.past ? bounds.header.room : 0;

/** How much of the screen's bottom the card in play's folded tab covers at `scale` (#775): none on the whole map. */
const footAt = (scale: number, bounds: Bounds): number =>
  bounds.header !== undefined && scale > bounds.header.past ? (bounds.header.foot ?? 0) : 0;

/**
 * The view kept between the whole map fitting and MAX_ZOOM times that, and never dragged off the screen, or, zoomed
 * in under a header, off the screen below it; zoomed in over the folded tab, it may be dragged up clear of the tab.
 */
export function clampView(view: View, bounds: Bounds): View {
  const low = minScale(bounds);
  const scale = clamp(view.scale, low, low * MAX_ZOOM);
  const top = topAt(scale, bounds);
  const foot = footAt(scale, bounds);
  return {
    scale,
    x: clampMove(view.x, bounds.content.w * scale, bounds.viewport.w),
    y: clampMove(view.y - top, bounds.content.h * scale, bounds.viewport.h - top - foot) + top,
  };
}

/** Zoom by `factor` around the screen point `at`, which keeps the same layout point under it (within the clamps). */
export function zoomAt(view: View, factor: number, at: Point, bounds: Bounds): View {
  const low = minScale(bounds);
  const scale = clamp(view.scale * factor, low, low * MAX_ZOOM);
  const ratio = scale / view.scale;
  return clampView({ scale, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio }, bounds);
}

/** Move the map by a drag of (dx, dy) screen px, within the clamps. */
export const panBy = (view: View, dx: number, dy: number, bounds: Bounds): View =>
  clampView({ ...view, x: view.x + dx, y: view.y + dy }, bounds);

/** The view at `scale` with the layout point `centre` in the middle of a screen of `size`. */
const centredOn = (centre: Point, scale: number, size: Size): View => ({
  scale,
  x: size.w / 2 - centre.x * scale,
  y: size.h / 2 - centre.y * scale,
});

/**
 * The view a tap on a glowing country that is still too small to pick zooms to (L7, #487): its region fitted to
 * the screen, or, when that draws its markers smaller than `pickScale`, the zoom raised to `pickScale` and centred
 * on the country. Never past `maxScale` (the largest zoom), keeping the same centre. The caller still clamps it to
 * the map's bounds, which may move it but no longer zooms it.
 */
export function focusTransform(region: Rect, country: Point, size: Size, pickScale: number, maxScale = Infinity): View {
  const fit = fitTransform(region, size);
  if (size.w <= 0 || size.h <= 0) return fit;
  if (fit.scale < pickScale) return centredOn(country, Math.min(pickScale, maxScale), size);
  if (fit.scale <= maxScale) return fit;
  return centredOn({ x: region.x + region.w / 2, y: region.y + region.h / 2 }, maxScale, size);
}

/** One direction's move that brings [low, high] inside [margin, screen - margin], or no move when it is already. */
function bringInside(low: number, high: number, screen: number, margin: number): number {
  if (low < margin) return margin - low;
  if (high > screen - margin) return Math.max(screen - margin - high, margin - low);
  return 0;
}

/**
 * The view moved, never zoomed, just enough to show `rect` (a marker, in layout units) with `margin` screen px
 * around it, below any header (#773) and above any folded tab (#775), within the clamps: where the keyboard's focus
 * goes, the map follows (L7, #487).
 */
export function revealView(view: View, rect: Rect, bounds: Bounds, margin = 8): View {
  const covered = topAt(view.scale, bounds);
  const foot = footAt(view.scale, bounds);
  const left = rect.x * view.scale + view.x;
  const top = rect.y * view.scale + view.y - covered;
  const dx = bringInside(left, left + rect.w * view.scale, bounds.viewport.w, margin);
  const dy = bringInside(top, top + rect.h * view.scale, bounds.viewport.h - covered - foot, margin);
  return dx === 0 && dy === 0 ? view : panBy(view, dx, dy, bounds);
}

const distance = ([a, b]: readonly [Point, Point]): number => Math.hypot(b.x - a.x, b.y - a.y);

/** How much a pinch zooms: the two fingers' distance now over their distance before; 1 when they started together. */
export function pinchFactor(before: readonly [Point, Point], now: readonly [Point, Point]): number {
  const from = distance(before);
  return from === 0 ? 1 : distance(now) / from;
}

/** The point halfway between two fingers. */
export const midpoint = ([a, b]: readonly [Point, Point]): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
