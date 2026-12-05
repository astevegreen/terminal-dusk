// The card face test page (cards/cards.tsx), as the card face e2e suites drive it (#775, #918): open it, show a
// state on it, find its longest card, and take a named screenshot.
import { expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";

/** Opens the card face test page, with its fonts loaded. */
export async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Shows `change` on the page. */
export const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);

/** The id of the card whose rules text is longest. */
export const longestCard = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.longest);

/** A screenshot named `<issue>-<name>-<width>.png`, attached to the test's report. */
export async function shoot(page: Page, testInfo: TestInfo, issue: number, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`${issue}-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}
