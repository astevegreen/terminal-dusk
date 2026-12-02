// What happens on screen when the era theme changes (#785; not a test file: only *.e2e.ts files are tests). An init
// script, like fixRandom and holdAi, watches the game root's `data-theme` from before the app loads. The test never
// sets the theme: the app changes it, on a live era start or a replay's step. At each change it records the theme
// before and after, the fixed pieces (stateChecks.ts FIXED_PIECES) that moved or changed size by more than a pixel
// since the last frame drawn before the change, and the animations and transitions that started with the change.
// #785 excuses Era 1's cursor blink (terminal.css) and the pulses on the countries a frame's own events touched
// (markers.css). A live era start also brings a new frame, so what that frame changes is left out too: the banner
// when its words change, the region header when the scoring walk opens with it, and the side to move's home
// pulse starting on a box that was not pulsing. Every animation running just after the change is listed apart, for
// reduced motion.
import type { Page } from "@playwright/test";
import { FIXED_PIECES } from "./stateChecks.ts";

/** One change of theme on the game's root. */
export type EraSwitch = {
  from: string;
  to: string;
  /** Animations and transitions that started with the change, other than the excused ones, by name. */
  started: string[];
  /** Every animation running just after the change, by name, excused or not. */
  running: string[];
  /** The fixed pieces showing before and after that moved or changed size, with both boxes. */
  moved: string[];
};

/** Records every change of the game root's theme in `window.eraSwitches`. Call before the page opens the app. */
export async function recordEraSwitches(page: Page): Promise<void> {
  await page.addInitScript(
    (pieces: Record<string, string>) => {
      type Box = { x: number; y: number; width: number; height: number };
      const EXCUSED = new Set(["terminal-blink", "dm-pulse-0", "dm-pulse-1", "dm-home-pulse"]);
      const switches: unknown[] = [];
      const nameOf = (a: Animation): string => {
        if (a instanceof CSSAnimation) return a.animationName;
        if (a instanceof CSSTransition) return `transition ${a.transitionProperty}`;
        return "script";
      };
      const boxes = (): Record<string, Box> => {
        const out: Record<string, Box> = {};
        for (const [name, selector] of Object.entries(pieces)) {
          const el = [...document.querySelectorAll(selector)].find((e) =>
            e.checkVisibility({ visibilityProperty: true }),
          );
          if (!el) continue;
          const r = el.getBoundingClientRect();
          out[name] = { x: r.x, y: r.y, width: r.width, height: r.height };
        }
        return out;
      };
      // What a frame shows that a live era start may change besides the theme.
      type Look = { boxes: Record<string, Box>; banner: string; walking: boolean; running: Set<Animation> };
      const lookNow = (): Look => ({
        boxes: boxes(),
        banner: document.querySelector('[data-testid="prompt"]')?.textContent ?? "",
        walking: document.querySelector('[data-testid="scoring-card"]') !== null,
        running: new Set(document.getAnimations()),
      });
      // The last frame drawn before the change.
      let before: Look | null = null;
      const eachFrame = (): void => {
        if (document.querySelector(".game")) before = lookNow();
        requestAnimationFrame(eachFrame);
      };
      requestAnimationFrame(eachFrame);
      const far = (a: Box, b: Box): boolean =>
        Math.abs(a.x - b.x) > 1 ||
        Math.abs(a.y - b.y) > 1 ||
        Math.abs(a.width - b.width) > 1 ||
        Math.abs(a.height - b.height) > 1;
      const round = (b: Box): string => [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 10) / 10).join(",");
      // A home box's pulse is the side to move's cue (#771): one starting on a box that was not pulsing is the new
      // frame's side to move; one starting again on a box already pulsing is the change restarting it.
      const targetOf = (a: Animation): Element | null => (a.effect as KeyframeEffect | null)?.target ?? null;
      const pulsingBefore = (was: Look, a: Animation): boolean =>
        [...was.running].some((b) => nameOf(b) === nameOf(a) && targetOf(b) === targetOf(a));
      const isNew = (was: Look, a: Animation): boolean =>
        !was.running.has(a) && (!EXCUSED.has(nameOf(a)) || (nameOf(a) === "dm-home-pulse" && pulsingBefore(was, a)));
      const movedSince = (was: Look, now: Look): string[] =>
        Object.keys(now.boxes)
          .filter((name) => !(name === "regionHeader" && now.walking && !was.walking))
          .filter((name) => !(name === "banner" && was.banner !== now.banner))
          .filter((name) => was.boxes[name] !== undefined && far(was.boxes[name], now.boxes[name]!))
          .map((name) => `${name} ${round(was.boxes[name]!)} -> ${round(now.boxes[name]!)}`);
      new MutationObserver((records) => {
        for (const record of records) {
          const el = record.target as Element;
          const to = el.getAttribute("data-theme") ?? "";
          if (!el.classList.contains("game") || record.oldValue === null || record.oldValue === to) continue;
          const was = before ?? lookNow();
          const now = lookNow();
          const started = [...now.running].filter((a) => isNew(was, a)).map(nameOf);
          const running = [...now.running].map(nameOf);
          switches.push({ from: record.oldValue, to, started, running, moved: movedSince(was, now) });
        }
      }).observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-theme"],
        attributeOldValue: true,
      });
      Object.assign(window, { eraSwitches: switches });
    },
    FIXED_PIECES as Record<string, string>,
  );
}

/** The theme changes recorded so far, oldest first. */
export const eraSwitches = (page: Page): Promise<EraSwitch[]> =>
  page.evaluate(() => (window as unknown as { eraSwitches: EraSwitch[] }).eraSwitches.slice());

/** Forgets the changes recorded so far. */
export const clearEraSwitches = (page: Page): Promise<void> =>
  page.evaluate(() => {
    (window as unknown as { eraSwitches: unknown[] }).eraSwitches.length = 0;
  });

/** The theme on the game's root now. */
export const themeNow = async (page: Page): Promise<string> =>
  (await page.locator(".game").first().getAttribute("data-theme")) ?? "";
