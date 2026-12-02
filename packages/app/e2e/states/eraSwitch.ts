// What happens on screen when the era theme changes (#785; not a test file: only *.e2e.ts files are tests). An init
// script, like fixRandom and holdAi, watches the game root's `data-theme` from before the app loads. The test never
// sets the theme: the app changes it, on a live era start or a replay's step. At each change it records the theme
// before and after, the fixed pieces (stateChecks.ts FIXED_PIECES) that moved or changed size by more than a pixel
// since the last frame drawn before the change, and the animations and transitions that started with the change. The
// ones #785 excuses are left out: Era 1's cursor blink (terminal.css) and the pulses on the countries a frame's own
// events touched (markers.css); every animation still running at the change is listed apart, for reduced motion.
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
      const EXCUSED = new Set(["terminal-blink", "dm-pulse-0", "dm-pulse-1"]);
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
      // The last frame drawn: its boxes, and the animations then running.
      let before: Record<string, Box> = {};
      let runningBefore = new Set<Animation>();
      const eachFrame = (): void => {
        if (document.querySelector(".game")) {
          before = boxes();
          runningBefore = new Set(document.getAnimations());
        }
        requestAnimationFrame(eachFrame);
      };
      requestAnimationFrame(eachFrame);
      const far = (a: Box, b: Box): boolean =>
        Math.abs(a.x - b.x) > 1 ||
        Math.abs(a.y - b.y) > 1 ||
        Math.abs(a.width - b.width) > 1 ||
        Math.abs(a.height - b.height) > 1;
      const round = (b: Box): string => [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 10) / 10).join(",");
      new MutationObserver((records) => {
        for (const record of records) {
          const el = record.target as Element;
          const to = el.getAttribute("data-theme") ?? "";
          if (!el.classList.contains("game") || record.oldValue === null || record.oldValue === to) continue;
          const after = boxes();
          const animations = document.getAnimations();
          const started = animations.filter((a) => !runningBefore.has(a) && !EXCUSED.has(nameOf(a))).map(nameOf);
          const moved = Object.keys(after)
            .filter((name) => before[name] !== undefined && far(before[name]!, after[name]!))
            .map((name) => `${name} ${round(before[name]!)} -> ${round(after[name]!)}`);
          switches.push({ from: record.oldValue, to, started, running: animations.map(nameOf), moved });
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
