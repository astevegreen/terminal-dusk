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

/** A focused control that showed no focus ring, or had no accessible name (B59, #1041). */
export type FocusFault = { control: string; fault: "no focus ring" | "no name" };

type Watch = { drops: FocusDrop[]; faults: FocusFault[]; open: () => FocusDrop | null };

/** Starts the watcher in every page the test opens; read what it saw with `focusDrops`. */
export async function watchFocus(page: Page): Promise<void> {
  await page.addInitScript(
    ({ limit, still }: { limit: number; still: string }) => {
      const drops: FocusDrop[] = [];
      const faults: FocusFault[] = [];
      const hasName = (el: Element): boolean => {
        const text = [el.getAttribute("aria-label"), el.textContent, el.getAttribute("title")];
        if (text.some((t) => (t ?? "").trim() !== "")) return true;
        const by = el.getAttribute("aria-labelledby");
        const named = by?.split(" ").some((id) => (document.getElementById(id)?.textContent ?? "").trim() !== "");
        if (named === true) return true;
        const labels = (el as HTMLInputElement).labels;
        return Array.from(labels ?? []).some((l) => (l.textContent ?? "").trim() !== "");
      };
      const hasRing = (el: Element): boolean => {
        // On the control itself, or on the frame drawn inside it, as on a country's badge (map/markers.css).
        return [getComputedStyle(el), getComputedStyle(el, "::before")].some((css, at) => {
          if (at === 1 && css.content === "none") return false;
          const outline = css.outlineStyle !== "none" && Number.parseFloat(css.outlineWidth) > 0;
          return outline || css.boxShadow !== "none";
        });
      };
      document.addEventListener(
        "focusin",
        (event) => {
          const el = event.target;
          if (!(el instanceof HTMLElement) || el === document.body) return;
          const control = `${el.tagName.toLowerCase()}:${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40) || el.className}`;
          const interactive = "button, a[href], input, select, textarea, summary, [role='button']";
          if (el.matches(interactive) && el.matches(":focus-visible") && !hasRing(el))
            faults.push({ control, fault: "no focus ring" });
          if (!hasName(el)) faults.push({ control, fault: "no name" });
        },
        true,
      );
      const name = (el: Element): string =>
        el.getAttribute("aria-label") ?? ((el.textContent ?? "").trim().slice(0, 40) || el.tagName);
      let lostAt: number | null = null;
      let last: string | null = null;
      const open = (): FocusDrop | null => {
        const ms = lostAt === null ? 0 : Math.round(performance.now() - lostAt);
        return last !== null && ms > limit ? { after: last, ms, back: still } : null;
      };
      (globalThis as unknown as { focusWatch: Watch }).focusWatch = { drops, faults, open };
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
export function focusDrops(page: Page): Promise<FocusDrop[]> {
  return page.evaluate(() => {
    const watch = (globalThis as unknown as { focusWatch: Watch }).focusWatch;
    const open = watch.open();
    return open === null ? [...watch.drops] : [...watch.drops, open];
  });
}

/** Every control the keyboard focused that showed no focus ring or had no name (empty when all did). */
export function focusFaults(page: Page): Promise<FocusFault[]> {
  return page.evaluate(() => [...(globalThis as unknown as { focusWatch: Watch }).focusWatch.faults]);
}
