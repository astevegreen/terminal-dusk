// Keyboard play's focus watcher (#1041): records every time focus is left on the page (no control focused) for more
// than half a second after the player has focused something, and what was focused before and after. A keyboard
// player's next Tab starts again from the top of the screen after such a loss, and a screen reader goes quiet.
import type { Page } from "@playwright/test";

/** One loss of focus: the control focused before it, how long the page held focus, and where focus came back. */
export type FocusDrop = { after: string; ms: number; back: string };

/** Longer than this on the page counts as a loss. */
export const FOCUS_LOSS_MS = 500;

/** What `back` says of a loss that has not ended when the watcher is read. */
export const STILL_LOST = "(still on the page)";

type Watch = { drops: FocusDrop[]; open: () => FocusDrop | null };

/** Starts the watcher in every page the test opens; read what it saw with `focusDrops`. */
export async function watchFocus(page: Page): Promise<void> {
  await page.addInitScript(
    ({ limit, still }: { limit: number; still: string }) => {
      const drops: FocusDrop[] = [];
      const name = (el: Element): string =>
        el.getAttribute("aria-label") ?? ((el.textContent ?? "").trim().slice(0, 40) || el.tagName);
      let lostAt: number | null = null;
      let last: string | null = null;
      const open = (): FocusDrop | null => {
        const ms = lostAt === null ? 0 : Math.round(performance.now() - lostAt);
        return last !== null && ms > limit ? { after: last, ms, back: still } : null;
      };
      (globalThis as unknown as { focusWatch: Watch }).focusWatch = { drops, open };
      setInterval(() => {
        const at = document.activeElement;
        const onPage = at === null || at === document.body || at === document.documentElement;
        if (onPage) {
          lostAt ??= performance.now();
          return;
        }
        const lost = open();
        if (lost !== null) drops.push({ ...lost, back: name(at) });
        lostAt = null;
        last = name(at);
      }, 50);
    },
    { limit: FOCUS_LOSS_MS, still: STILL_LOST },
  );
}

/** What `page`'s watcher has seen so far, with a loss still going on at the end. */
export async function focusDrops(page: Page): Promise<FocusDrop[]> {
  return page.evaluate(() => {
    const watch = (globalThis as unknown as { focusWatch: Watch }).focusWatch;
    const open = watch.open();
    return open === null ? [...watch.drops] : [...watch.drops, open];
  });
}
