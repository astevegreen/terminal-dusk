// The way a small panel opened from a button on the screen closes (the tech race's steps, #882; the Contingency decks'
// list, #888): on Escape that nothing took first (the keyboard then goes back to the button), on a tap outside it and
// when anything else on the screen opens (openOne.ts). It says it has opened, so everything else closes.
import { useEffect } from "react";
import { announceOpen, onOtherOpen } from "./openOne.ts";
import type { Opener } from "./openOne.ts";

/** How many of these panels are open now. */
let openNow = 0;

/** Whether one is open: what lies under it leaves it the Escape key (revealPanel.tsx). */
export const popoverOpen = (): boolean => openNow > 0;

/** While `open`, `who`'s panel closes by `close`; `back` puts the keyboard back where it was opened from; `wrap` is
 *  the panel with its button, so a tap on either is no tap outside. */
export function useDismiss(
  who: Opener,
  open: boolean,
  close: () => void,
  back: () => void,
  wrap: { current: HTMLElement | null },
): void {
  useEffect(() => {
    if (!open) return;
    announceOpen(document, who);
    openNow += 1;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      close();
      back();
    };
    const onTap = (event: Event): void => {
      if (!(event.target instanceof Node) || wrap.current?.contains(event.target)) return;
      close();
    };
    const stopHearing = onOtherOpen(document, who, close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onTap);
    return () => {
      openNow -= 1;
      stopHearing();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onTap);
    };
  }, [open]);
}
