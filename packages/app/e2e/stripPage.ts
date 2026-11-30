// Drives the strip test page (strip/strip.tsx, #770) from the Playwright tests (not a test file: only *.e2e.ts files
// are tests): the real game-against-the-AI view, whose waiting decision, log and refusals the test sets, with a clock
// that only moves when the test moves it, so the thin banner's newest line stays until then.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { menuButton } from "./menu.ts";
import type { StripChange, StripPage } from "./strip/strip.tsx";

export const FIRST = "LIO placed 1 influence in Poland for 1 point.";
export const SECOND = "SAE placed 1 influence in Ukraine for 1 point.";
const START = new Date("2030-01-01T00:00:00Z");

/** The test page, with a stopped clock. */
export async function openStripPage(page: Page): Promise<void> {
  await page.clock.install({ time: START });
  await page.goto("/e2e/strip/index.html");
  await expect(menuButton(page)).toBeVisible();
  await page.clock.pauseAt(new Date(START.getTime() + 60_000));
}

export const change = (page: Page, what: StripChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { stripPage: StripPage }).stripPage.set(c), what);

/** Every answer the page's screen has sent. */
export const sent = (page: Page): Promise<StripPage["answers"]> =>
  page.evaluate(() => (window as unknown as { stripPage: StripPage }).stripPage.answers);
