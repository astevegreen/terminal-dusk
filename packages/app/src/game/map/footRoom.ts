// The room the zoom keeps clear at the bottom of the map area (#775, #1038): under the card in play's folded tab and,
// on a large screen, under the lasting chips that stand above it in the map's bottom left corner, so no country is
// framed under either. On a phone the chips are in a row of their own above the map, and take none of it.
import { cssLength } from "./uiScale.ts";
import { playedTabRoom } from "../playedCard.tsx";
import type { Rect } from "./layout.ts";

/**
 * The space kept above the chips, in CSS px at 1280x800 (it grows with the furniture, --ui-px): over half a country's tap
 * target (45 px tall), whose box is drawn aside from the point the zoom frames, so its middle stays clear.
 */
const ABOVE_CHIPS = 30;

/**
 * What the card in play's folded tab and the lasting chips cover of the map area `area`, in its own px (#1106): the
 * boxes themselves, where `footRoom` is the height kept for them. A phone's chips, above the map, cover none of it.
 */
export function footCovers(area: HTMLElement): Rect[] {
  const map = area.getBoundingClientRect();
  const drawn =
    area.closest(".game")?.querySelectorAll(".lasting-chips > li:not([data-out]) > *, .game-played-tab") ?? [];
  return [...drawn].flatMap((element) => {
    const box = element.getBoundingClientRect();
    const across = box.width > 0 && box.right > map.left && box.left < map.right;
    const down = box.height > 0 && box.bottom > map.top && box.top < map.bottom;
    return across && down ? [{ x: box.left - map.left, y: box.top - map.top, w: box.width, h: box.height }] : [];
  });
}

/** How much of the bottom of the map area `area` the tab and the chips cover, with a little space, in CSS px. */
export function footRoom(area: HTMLElement): number {
  const dock = area.closest(".game")?.querySelector<HTMLElement>(":scope > .lasting-dock") ?? null;
  const tab = playedTabRoom(area);
  if (dock?.offsetParent == null) return tab;
  const map = area.getBoundingClientRect();
  const chips = dock.getBoundingClientRect();
  // In a row above the map (a phone), they lie outside it.
  if (chips.top < map.top) return tab;
  const cover = map.bottom - chips.top;
  return Math.max(tab, cover > 0 ? cover + ABOVE_CHIPS * (cssLength(area, "--ui-px") ?? 1) : 0);
}
