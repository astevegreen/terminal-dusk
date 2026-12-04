// The log reads top to bottom, so its box keeps the newest line in view (#877): opening the log shows the bottom, a
// line that arrives while the reader is at the bottom keeps them there, and a reader who scrolled up to older lines is
// not pulled down. The box is the scrolling element around the list (the log's section).
import { useEffect, useRef } from "react";
import type { RefObject } from "react";

/** How near the bottom still counts as at the bottom, for fractional scroll positions. */
const SLACK = 2;

/** True when the box shows its last line. */
export function atBottom(box: Pick<HTMLElement, "scrollTop" | "clientHeight" | "scrollHeight">): boolean {
  return box.scrollHeight - box.scrollTop - box.clientHeight <= SLACK;
}

/**
 * Keeps the list's scrolling box at its bottom while the reader is there. `lines` is how many lines the list has; a
 * change of it is a new line. A box that was hidden (the closed drawer) and shows again goes to the bottom.
 */
export function useStickToBottom(list: RefObject<HTMLElement | null>, lines: number): void {
  const stuck = useRef(true);
  useEffect(() => {
    const box = list.current?.parentElement;
    if (!box) return;
    const down = (): void => {
      box.scrollTop = box.scrollHeight;
    };
    const onScroll = (): void => {
      // A hidden box says nothing true about where the reader is.
      if (box.clientHeight > 0) stuck.current = atBottom(box);
    };
    box.addEventListener("scroll", onScroll);
    let shown = box.clientHeight > 0;
    const watch =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const now = box.clientHeight > 0;
            if (now && !shown) stuck.current = true;
            shown = now;
            if (now && stuck.current) down();
          });
    watch?.observe(box);
    if (stuck.current) down();
    return () => {
      box.removeEventListener("scroll", onScroll);
      watch?.disconnect();
    };
    // A new line (`lines`) runs it again, which scrolls to the bottom only while the reader is there.
  }, [list, lines]);
}
