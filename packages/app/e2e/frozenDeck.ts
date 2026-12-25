// The frozen first deck for tests that play one known game (#1106; packages/content/src/test/frozenDeck.ts). Not a test
// file: only *.e2e.ts files are tests. The app's cards all come from content's src/firstDeck.ts, so the dev server's
// request for that one module is answered with the frozen one, and the same seed plays the same game whatever a card
// batch changes. For tests of a screen or a rule. A test about the shipped cards (every card opens whole, the longest
// card fits) keeps the shipped deck.
import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";

const SHIPPED = /\/packages\/content\/src\/firstDeck\.ts(\?|$)/;

/**
 * Makes `page` play the frozen deck, or `deck`, another file beside it (content/src/test), before the app loads. Returns a check, for the test's end, that the app really was
 * given it: a module path that moved would otherwise put the seeded game on the shipped deck without a word.
 */
export async function playFrozenDeck(page: Page, deck = "frozenDeck.ts"): Promise<() => void> {
  let served = 0;
  await page.route(SHIPPED, async (route) => {
    const url = route.request().url().replace("/src/firstDeck.ts", `/src/test/${deck}`);
    const response = await route.fetch({ url });
    expect(response.ok(), url).toBe(true);
    served += 1;
    await route.fulfill({ response });
  });
  return () => expect(served, "the page was given the frozen deck").toBeGreaterThan(0);
}

/** `test`, on the frozen deck. */
export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    const wasServed = await playFrozenDeck(page);
    await use(page);
    // A test that failed or was skipped says so itself.
    if (testInfo.status === "passed") wasServed();
  },
});
