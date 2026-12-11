// The #1034 sweep's screen sizes, with the phone at two screen densities, and a page opened at one of them (not a test
// file: only *.e2e.ts files are tests). Each page starts with the move speed at Instant, as playwright.config.ts does.
import type { Browser, Page } from "@playwright/test";

export type SweepSize = { name: string; width: number; height: number; scale: number };

export const SWEEP_SIZES: SweepSize[] = [
  { name: "844x390 density 2", width: 844, height: 390, scale: 2 },
  { name: "844x390 density 3", width: 844, height: 390, scale: 3 },
  { name: "1280x800", width: 1280, height: 800, scale: 1 },
  { name: "2560x1440", width: 2560, height: 1440, scale: 1 },
];

/** A page in its own browser context at `size`; close `page.context()` when done. */
export async function sizedPage(browser: Browser, baseURL: string, size: SweepSize): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.scale,
    storageState: {
      cookies: [],
      origins: [{ origin: baseURL, localStorage: [{ name: "move.speed", value: "instant" }] }],
    },
  });
  return context.newPage();
}
