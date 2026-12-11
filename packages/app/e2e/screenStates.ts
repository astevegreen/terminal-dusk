// The checks a home menu list screen's test page gets in each state (replays.e2e.ts, continue.e2e.ts; not a test
// file: only *.e2e.ts files are tests): at the phone size (844x390) and the desktop sizes, the state shows its words,
// every button is a whole 44 px tap target, and nothing scrolls sideways.
import { expect, test } from "@playwright/test";
import { expectTapTargets, shoot } from "./measure.ts";
import { sizesFor } from "./sizes.ts";

/** One test for each state of `words`: `page?state=<state>` shows its words under the `heading`. */
export function testScreenStates(page: string, heading: string, shotName: string, words: Record<string, string>): void {
  for (const [state, text] of Object.entries(words)) {
    test(`${shotName} ${state}: shows its words, keeps tap targets, and does not scroll sideways`, async ({
      page: browser,
    }, testInfo) => {
      for (const size of sizesFor(browser)) {
        await browser.setViewportSize(size);
        await browser.goto(`${page}?state=${state}`);
        await expect(browser.getByRole("heading", { level: 1, name: heading })).toBeVisible();
        await expect(browser.getByText(text, { exact: false }).first()).toBeVisible();
        await expect(browser.getByRole("button", { name: "Back" })).toBeVisible();
        const noSideScroll = await browser.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        expect(noSideScroll, `${size.width}`).toBe(true);
        await expectTapTargets(browser);
        await shoot(browser, testInfo, shotName, state);
      }
    });
  }
}
