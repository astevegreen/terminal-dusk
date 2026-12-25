// Zoomed in, a country's plaque never lies under what the screen draws over the map's edges: the region header, the
// move's notes and the lasting chips, the picture's credit (#1087), and the status strip, the thin banner under it, the map's view buttons
// the hand strip and the replay screen's step controls (#1034). The map goes on under them where it is panned or zoomed, so a plaque that meets one has
// its name and numbers cut across or hidden by it. Once the view settles, such a plaque is put aside: its marker gets
// `data-covered`, which hides the plaque (markers.css) until the view moves it clear. The country's button is
// untouched, so the map reads out and answers as before. Only on a zoomed view: the whole map frames its plaques clear
// of the edges already.

export type Box = { left: number; top: number; right: number; bottom: number };

/** Whether two boxes share any area. */
export const meets = (a: Box, b: Box): boolean =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Which of `plaques` (by index) meet any of `covers`. A plaque with no size is not drawn and meets nothing. */
export function coveredPlaques(plaques: readonly Box[], covers: readonly Box[]): boolean[] {
  return plaques.map((p) => p.right > p.left && p.bottom > p.top && covers.some((c) => meets(p, c)));
}

/** How long the view must stay still before the plaques are checked again, in ms. */
export const COVER_SETTLE_MS = 100;

const boxOf = (el: Element): Box => el.getBoundingClientRect();

/** The pieces of the screen drawn over the map's edges, outside the map's own box: the status strip, the thin banner,
 *  the hand strip and, on the replay screen, the step controls (drawn in the bottom edge above the hand strip). */
const SCREEN_COVERS = ".game-top, .game-prompt, .game-strip, .replay-controls";

/** The boxes inside the game that hold strips: the status strip's, the bottom edge, the map's own and the lasting
 *  chips' dock, which keeps its size whatever row of chips stands in it (#1106). */
const STRIP_BOXES = ".game-top, .game-bottom, .dm, .lasting-dock";

/** The strips whose size the watching follows: what `watchCovers` observes, in the game or replay root. */
const WATCHED_STRIPS = `:scope > .move-notes, :scope > .lasting-dock, :scope > .lasting-dock > *, .dm-header, .dm-tools, ${SCREEN_COVERS}`;

/**
 * The watched strips of `root` that sit where no arrival is heard: the watching listens to the root and the boxes of
 * STRIP_BOXES only, so a strip drawn later inside a wrapper would go unseen. A test over the real screens fails on
 * any such strip, so a new wrapper is caught when it is made, not as a plaque left under a late strip.
 */
export function unlistenedStrips(root: Element): Element[] {
  return [...root.querySelectorAll(WATCHED_STRIPS)].filter((el) => {
    const parent = el.parentElement;
    return parent !== null && parent !== root && !parent.matches(STRIP_BOXES);
  });
}

/** What lies over the map's edges now: the header and its arrows, the view buttons, each of the move's notes, the
 *  credit, and the strips of the screen. */
function coversOf(area: HTMLElement): Box[] {
  const game = area.closest(".game, .replay");
  const found = [
    ...(area.closest(".dm")?.querySelectorAll(".dm-header, .dm-credit, .dm-tools") ?? []),
    ...(game?.querySelectorAll(":scope > .move-notes > *, :scope > .lasting-dock > *") ?? []),
    ...(game?.querySelectorAll(SCREEN_COVERS) ?? []),
  ];
  return found.map(boxOf).filter((b) => b.right > b.left && b.bottom > b.top);
}

/** Marks each marker of `wrapper` whose plaque meets a cover, and clears the mark on the others and on a whole map. */
export function markCovered(area: HTMLElement, wrapper: HTMLElement): void {
  const markers = [...wrapper.querySelectorAll<HTMLElement>(".dm-marker")];
  const zoomed = wrapper.dataset["whole"] === "false";
  const plaques = markers.map((m) => m.querySelector(".dm-plaque"));
  const hit = zoomed
    ? coveredPlaques(
        plaques.map((p) => (p === null ? { left: 0, top: 0, right: 0, bottom: 0 } : boxOf(p))),
        coversOf(area),
      )
    : [];
  markers.forEach((marker, i) => {
    if (hit[i] === true) marker.dataset["covered"] = "true";
    else delete marker.dataset["covered"];
  });
}

/**
 * Keeps the marks right: checked a moment after the view stops moving (its transform and settled attributes are what
 * change) and when the notes or the header change size or the map area is resized. Returns what stops the watching.
 */
export function watchCovers(area: HTMLElement, wrapper: HTMLElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => markCovered(area, wrapper), COVER_SETTLE_MS);
  };
  const mutations = typeof MutationObserver === "undefined" ? null : new MutationObserver(later);
  mutations?.observe(wrapper, { attributes: true, attributeFilter: ["style", "data-form", "data-whole"] });
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(later);
  sizes?.observe(area);
  const root = area.closest(".game, .replay");
  // The strips seen so far: one that appears later (a screen part drawn after the watching started) is watched from then
  // on, and one that leaves the page is let go.
  const watched = new Set<Element>();
  const watchNew = (): void => {
    const found = root?.querySelectorAll(WATCHED_STRIPS);
    found?.forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      sizes?.observe(el);
    });
  };
  /** Lets go of the strips that are no longer on the page. */
  const dropGone = (): void => {
    for (const el of watched) {
      if (root?.contains(el) === true) continue;
      watched.delete(el);
      sizes?.unobserve(el);
    }
  };
  // Only the game's own children and the few boxes that hold strips are listened to, not the whole tree under it.
  const arrivals =
    typeof MutationObserver === "undefined" || root == null
      ? null
      : new MutationObserver(() => {
          const before = new Set(watched);
          dropGone();
          watchNew();
          // A box that left the page is let go with its strips: its entry would keep it in memory.
          for (const box of listened) if (!root.contains(box)) listened.delete(box);
          listenTo(root);
          if (before.size !== watched.size || [...watched].some((el) => !before.has(el))) later();
        });
  const listened = new Set<Element>();
  const listenTo = (game: Element): void => {
    for (const box of [game, ...game.querySelectorAll(STRIP_BOXES)]) {
      if (listened.has(box)) continue;
      listened.add(box);
      arrivals?.observe(box, { childList: true });
    }
  };
  if (root != null) listenTo(root);
  watchNew();
  later();
  return () => {
    clearTimeout(timer);
    mutations?.disconnect();
    arrivals?.disconnect();
    sizes?.disconnect();
  };
}
