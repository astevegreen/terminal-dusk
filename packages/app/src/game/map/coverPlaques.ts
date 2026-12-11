// Zoomed in, a country's plaque never lies under the region header, the move's notes or the picture's credit (#1087).
// Those three are drawn over the map's edges, and the map goes on under them where it is panned or zoomed, so a plaque
// that meets one has its name and numbers cut across or hidden by it. Once the view settles, such a plaque is put
// aside: its marker gets `data-covered`, which hides the plaque (markers.css) until the view moves it clear. The
// country's button is untouched, so the map reads out and answers as before. Only on a zoomed view: the whole map frames
// its plaques clear of the edges already.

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

/** What lies over the map's edges now: the header and its arrows, each of the move's notes, and the credit. */
function coversOf(area: HTMLElement): Box[] {
  const game = area.closest(".game");
  const found = [
    ...(area.closest(".dm")?.querySelectorAll(".dm-header, .dm-credit") ?? []),
    ...(game?.querySelectorAll(":scope > .move-notes > *") ?? []),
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
  const others = area.closest(".game")?.querySelectorAll(":scope > .move-notes, .dm-header");
  others?.forEach((el) => sizes?.observe(el));
  later();
  return () => {
    clearTimeout(timer);
    mutations?.disconnect();
    sizes?.disconnect();
  };
}
