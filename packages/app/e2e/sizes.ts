// The screen sizes the L10 (#490) tests check (not a test file: only *.e2e.ts files are tests). Each project checks
// its own size, and the desktop project 1920x1080 too, so the third size of #490's acceptance is covered without a
// third project running every other test again, and without a test that skips itself.
import type { Page } from "@playwright/test";

export type Size = { width: number; height: number };

/** A large monitor: the largest size #490's acceptance names. */
export const LARGE_MONITOR: Size = { width: 1920, height: 1080 };

/** The two bigger screens #879 checks as well (a 2560x1440 monitor and a 3840x2160 "4K" one). */
export const QHD_MONITOR: Size = { width: 2560, height: 1440 };
export const UHD_MONITOR: Size = { width: 3840, height: 2160 };

/** The sizes the big-screen run (e2e/bigScreen.e2e.ts) goes through, from the 1280x800 baseline up. */
export const BIG_SIZES: Size[] = [{ width: 1280, height: 800 }, LARGE_MONITOR, QHD_MONITOR, UHD_MONITOR];

/**
 * The scale the stylesheets give a size (typeScale.css, --ui-px): the screen's size over 1280x800, width or height,
 * whichever is smaller, never below 1 and at most 3. Below 1200 px wide there is no scale: a phone is 1.
 */
export const uiScale = (size: Size): number =>
  size.width < 1200 ? 1 : Math.min(3, Math.max(1, Math.min(size.width / 1280, size.height / 800)));

/** The project's own size, then 1920x1080 when the project is a desktop one. */
export function sizesFor(page: Page): Size[] {
  const own = page.viewportSize()!;
  return own.width >= 1000 ? [own, LARGE_MONITOR] : [own];
}

/** Whether a size is large (1200 px wide and up, src/game/largeScreen.ts). */
export const isLarge = (size: Size): boolean => size.width >= 1200;
