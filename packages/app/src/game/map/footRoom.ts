// The room the zoom keeps clear at the bottom of the map area (#775, #1038): under the card in play's folded tab and,
// on a large screen, under the lasting chips that stand above it in the map's bottom left corner, so no country is
// framed under either. On a phone the chips are in a row of their own above the map, and take none of it.
import { cssLength } from "./uiScale.ts";
import { playedTabRoom } from "../playedCard.tsx";

/**
 * The space kept above the chips, in CSS px at 1280x800 (it grows with the furniture, --ui-px): over half a country's tap
 * target (45 px tall), whose box is drawn aside from the point the zoom frames, so its middle stays clear.
 */
const ABOVE_CHIPS = 30;

/** How much of the bottom of the map area `area` the tab and the chips cover, with a little space, in CSS px. */
export function footRoom(area: HTMLElement): number {
  const dock = area.closest(".game")?.querySelector<HTMLElement>(":scope > .lasting-dock") ?? null;
  const tab = playedTabRoom(area);
  if (dock === null || dock.offsetParent === null) return tab;
  const map = area.getBoundingClientRect();
  const chips = dock.getBoundingClientRect();
  // In a row above the map (a phone), they lie outside it.
  if (chips.top < map.top) return tab;
  const cover = map.bottom - chips.top;
  return Math.max(tab, cover > 0 ? cover + ABOVE_CHIPS * (cssLength(area, "--ui-px") ?? 1) : 0);
}
