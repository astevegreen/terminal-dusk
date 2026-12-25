// The deck the app's page plays, read from the page (deckInPage.ts) (not a test file).
import type { Page } from "@playwright/test";

export type PageCard = { name: string; id: string; affiliation: string; leaves: boolean; asks: boolean };
export type PageDeck = {
  /** Each era's card with the longest rules text, by name. */
  longest: Record<string, string>;
  cards: PageCard[];
};

export async function pageDeck(page: Page): Promise<PageDeck> {
  await page.addScriptTag({ url: "/e2e/states/deckInPage.ts", type: "module" });
  await page.waitForFunction(() => "pageDeck" in window);
  return page.evaluate(() => (window as unknown as { pageDeck: PageDeck }).pageDeck);
}
