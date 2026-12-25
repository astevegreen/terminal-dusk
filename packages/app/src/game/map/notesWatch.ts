// Watches the move's notes (#972) stand below the region header while the map is zoomed in: a note that grows,
// shrinks or appears (a longer summary, more chips) changes the room the zoom keeps clear (headerRoom), so the map
// measures again, and frames the region it was aimed at anew when the notes' new size lies over a country.
import type { RegionId } from "@terminal-dusk/engine";
import type { MapControl } from "./mapControlTypes.ts";

/** How long after a note is added a tap on it is ignored, in ms (#1028). */
export const NOTES_TAP_GUARD_MS = 300;

/** Whether any country marker of `within` is drawn under `notes`: under the row in it, for the lasting chips' dock, which
 *  is as wide as the row may grow (#1106). */
function overCountry(within: Element, notes: Element): boolean {
  const over = notes.className === "lasting-dock" ? (notes.firstElementChild ?? notes) : notes;
  const n = over.getBoundingClientRect();
  return [...within.querySelectorAll(".dm-marker")].some((m) => {
    const r = m.getBoundingClientRect();
    return r.width > 0 && r.right > n.left && r.left < n.right && r.bottom > n.top && r.top < n.bottom;
  });
}

/** The move's notes and the lasting chips' dock (#1038), the children of the game that the zoom watches. */
export const NOTE_BOXES = ":scope > .move-notes, :scope > .lasting-dock";

/** The chips, and "+N more", that `records` bring back into the row: there all along, but unseen (chipRow.tsx), so new to
 *  the eye. */
const backInRow = (records: readonly MutationRecord[]): Node[] =>
  records
    .filter(({ type, target }) => type === "attributes" && (target as HTMLElement).dataset["out"] === undefined)
    .map(({ target }) => target);

/** Watches one note `notes` beside `area`'s map: see watchNotes. */
function watchOne(
  area: HTMLElement,
  notes: Element,
  made: MapControl,
  showRegion: { readonly current: (id: RegionId) => void },
): () => void {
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
  // A note that lands under a finger already on its way to a country would take that tap. A tap on a note that was
  // added a moment ago is ignored: only the time it appeared, no animation (replayEras). A control that was already
  // there is tapped as usual, whatever else changes around it.
  const addedAt = new WeakMap<Node, number>();
  // What a node reads and looks like, to tell a note put back in place of itself (a chip that React mounts again when
  // its beat ends) from one that is new.
  const looks = (node: Node): string => `${(node as Element).className ?? ""}|${node.textContent ?? ""}`;
  const changes = new MutationObserver((records) => {
    const now = performance.now();
    const gone = new Map<string, number | undefined>();
    for (const record of records) for (const node of record.removedNodes) gone.set(looks(node), addedAt.get(node));
    for (const back of backInRow(records)) addedAt.set(back, now);
    for (const record of records) {
      for (const node of record.addedNodes) {
        const same = looks(node);
        if (gone.has(same)) {
          const since = gone.get(same);
          if (since !== undefined) addedAt.set(node, since);
        } else addedAt.set(node, now);
      }
    }
  });
  changes.observe(notes, { childList: true, subtree: true, attributeFilter: ["data-out"] });
  const guard = (event: Event): void => {
    const now = performance.now();
    for (let node = event.target as Node | null; node && node !== notes; node = node.parentNode) {
      if (now - (addedAt.get(node) ?? Number.NEGATIVE_INFINITY) >= NOTES_TAP_GUARD_MS) continue;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
  };
  const taps = ["pointerdown", "click"] as const;
  for (const type of taps) notes.addEventListener(type, guard, true);
  return () => {
    watch.disconnect();
    changes.disconnect();
    for (const type of taps) notes.removeEventListener(type, guard, true);
  };
}

/**
 * Starts watching the notes beside `area`'s map: the summary and the lasting chips' dock. `showRegion` is a ref: the
 * observer outlives the render the effect ran in, so it calls the one of the latest render. Returns what stops the
 * watching.
 */
export function watchNotes(
  area: HTMLElement,
  made: MapControl,
  showRegion: { readonly current: (id: RegionId) => void },
): () => void {
  const found = area.closest(".game")?.querySelectorAll(NOTE_BOXES) ?? [];
  if (typeof ResizeObserver === "undefined") return () => {};
  const stops = [...found].map((notes) => watchOne(area, notes, made, showRegion));
  return () => stops.forEach((stop) => stop());
}
