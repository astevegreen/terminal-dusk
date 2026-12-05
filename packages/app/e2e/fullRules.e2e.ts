// The card face's player text and its "Full rules" control (#918), at 844x390 and 1280x800, on the card face test
// page (cards/cards.tsx): a card shows its player text, with its exact rules text hidden; one Full rules control, at
// least 44 px each way, shows the exact text by click, and hides it again, by Enter and Space too; open, the card with
// the longest rules text still lies wholly between the status strip and the hand strip, with no scrolling inside;
// the same control is on the card lifted from the hand.
import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { liftedCard, playedCard, stripChips } from "./answer.ts";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);

const longestCard = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.longest);

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`918-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

/** The card lies wholly between the status strip and the hand strip, and does not scroll inside. */
async function expectWhole(page: Page, card: Locator): Promise<void> {
  const r = (await card.boundingBox())!;
  const top = (await page.locator(".game-top").boundingBox())!;
  const hand = (await page.getByTestId("hand").boundingBox())!;
  expect(r.y).toBeGreaterThanOrEqual(top.y + top.height - 0.5);
  expect(r.y + r.height).toBeLessThanOrEqual(hand.y + 0.5);
  expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
}

test("a card shows its player text, and Full rules shows and hides its exact rules text by click", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  await show(page, { inPlay: [await longestCard(page)], ask: "menu" });
  const card = playedCard(page);
  const player = card.locator(".card-player-text");
  const exact = card.locator(".hand-card-rules");
  const full = card.locator(".card-rules-full > summary");
  await expect(player).toBeVisible();
  await expect(exact).toBeHidden();
  await expect(full).toHaveText("Full rules");
  await expect(full).toHaveCount(1);
  const s = (await full.boundingBox())!;
  expect(s.height).toBeGreaterThanOrEqual(44);
  expect(s.width).toBeGreaterThanOrEqual(44);
  await shoot(page, testInfo, "player-text");

  await full.click();
  await expect(exact).toBeVisible();
  await expect(player).toBeHidden();
  await expectWhole(page, card);
  await shoot(page, testInfo, "full-rules");

  await full.click();
  await expect(exact).toBeHidden();
  await expect(player).toBeVisible();
});

test("Full rules opens and closes by keyboard, Enter and Space", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { inPlay: [await longestCard(page)], ask: "menu" });
  const card = playedCard(page);
  const full = card.locator(".card-rules-full > summary");
  const exact = card.locator(".hand-card-rules");
  await full.focus();
  await page.keyboard.press("Enter");
  await expect(exact).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(exact).toBeHidden();
  await page.keyboard.press("Space");
  await expect(exact).toBeVisible();
  await page.keyboard.press("Space");
  await expect(exact).toBeHidden();
});

test("the card lifted from the hand has the same Full rules control", async ({ page }) => {
  await openCardsPage(page);
  await stripChips(page).first().click();
  const lifted = liftedCard(page);
  await expect(lifted.locator(".card-player-text")).toBeVisible();
  const full = lifted.locator(".card-rules-full > summary");
  await expect(full).toHaveText("Full rules");
  await full.click();
  await expect(lifted.locator(".hand-card-rules")).toBeVisible();
  await expectWhole(page, lifted);
});
