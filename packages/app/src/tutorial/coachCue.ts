// A calm cue that the coach's words go on (audit G1): the panel caps its height between the bars and the words scroll
// inside it, with nothing to say so. While there is more below, the words fade out at their bottom edge (tutorial.css,
// `data-more`); the fade goes when the words fit or the player has scrolled to the end.
import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** Whether `body` has more words below the part showing; a pixel of rounding is no more. */
export const hasMore = (body: HTMLElement): boolean => body.scrollHeight - body.scrollTop - body.clientHeight > 1;

/** Keeps `data-more` on `body` true exactly while there is more to scroll to. Written on the element, not through React. */
export function useScrollCue(body: RefObject<HTMLElement | null>): void {
  // No dependency list, on purpose: it measures again after every render, which is how new words are noticed.
  useLayoutEffect(() => {
    const element = body.current;
    if (!element) return;
    const update = (): void => {
      element.dataset.more = String(hasMore(element));
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    // The panel's cap and the words both change what overflows.
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    watch?.observe(element);
    if (element.firstElementChild) watch?.observe(element.firstElementChild);
    return () => {
      element.removeEventListener("scroll", update);
      watch?.disconnect();
    };
  });
}
