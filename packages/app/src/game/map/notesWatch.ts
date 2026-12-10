// Watches the move's notes (#972) stand below the region header while the map is zoomed in: a note that grows,
// shrinks or appears (a longer summary, more chips) changes the room the zoom keeps clear (headerRoom), so the map
// measures again, and frames the region it was aimed at anew when the notes' new size lies over a country.
import type { RegionId } from "@terminal-dusk/engine";
import type { MapControl } from "./mapControlTypes.ts";

/** How long after the notes' content changes a tap on them is ignored, in ms (#1028). */
export const NOTES_TAP_GUARD_MS = 300;

/** Whether any country marker of `within` is drawn under `over`. */
function overCountry(within: Element, over: Element): boolean {
  const n = over.getBoundingClientRect();
  return [...within.querySelectorAll(".dm-marker")].some((m) => {
    const r = m.getBoundingClientRect();
    return r.width > 0 && r.right > n.left && r.left < n.right && r.bottom > n.top && r.top < n.bottom;
  });
}

/**
 * Starts watching the notes beside `area`'s map. `showRegion` is a ref: the observer outlives the render the effect
 * ran in, so it calls the one of the latest render. Returns what stops the watching.
 */
export function watchNotes(
  area: HTMLElement,
  made: MapControl,
  showRegion: { readonly current: (id: RegionId) => void },
): () => void {
  const notes = area.closest(".game")?.querySelector(":scope > .move-notes") ?? null;
  if (notes === null || typeof ResizeObserver === "undefined") return () => {};
  // The first report only says how large they are at the start; the map is already measured then.
  let noted: number | undefined;
  const watch = new ResizeObserver((entries) => {
    const height = entries[0]?.contentRect.height;
    const changed = noted !== undefined && height !== noted;
    noted = height;
    if (!changed) return;
    made.resize();
    const aimed = made.aimed();
    if (aimed !== undefined && !made.isWhole() && overCountry(area, notes)) showRegion.current(aimed);
  });
  watch.observe(notes);
  if (typeof MutationObserver === "undefined") return () => watch.disconnect();
  // A note that lands under a finger already on its way to a country would take that tap. Taps on the notes are
  // ignored for a moment after their content changes: only the time of the change, no animation (replayEras).
  let changedAt = Number.NEGATIVE_INFINITY;
  const changes = new MutationObserver(() => {
    changedAt = performance.now();
  });
  changes.observe(notes, { childList: true, subtree: true, characterData: true });
  const guard = (event: Event): void => {
    if (performance.now() - changedAt >= NOTES_TAP_GUARD_MS) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const taps = ["pointerdown", "click"] as const;
  for (const type of taps) notes.addEventListener(type, guard, true);
  return () => {
    watch.disconnect();
    changes.disconnect();
    for (const type of taps) notes.removeEventListener(type, guard, true);
  };
}
