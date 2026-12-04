// The log's card names (#775), at 844x390 and at 1280x800, on the card face test page (cards/cards.tsx): each card a
// log line names is a button of at least 44 px, named for the screen reader, that the keyboard reaches with Tab and
// opens with Enter; the card opens whole between the status strip and the hand strip, with Close only, and Escape
// closes it. A hidden draw has no card button. Pinned at the side of a large screen, the log stays, and the keyboard
// goes back to the card's name. The same face from the hand, the piles and the log is in cardFace.e2e.ts.
import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { liftedCard } from "./answer.ts";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);

/** The first two cards of the deck, and the one with the longest rules text. */
const someCards = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const cardsPage = (window as unknown as { cardsPage: CardsPage }).cardsPage;
    return [cardsPage.longest, cardsPage.cards[0]!.id];
  });

const logDrawer = (page: Page): Locator => page.getByRole("dialog", { name: "Game log" });
const logButton = (page: Page): Locator => page.locator(".game-log-button");
const logCards = (page: Page): Locator => logDrawer(page).locator(".log-card");

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`775-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

test("a card name in the log is a 44 px button that opens the card whole, by keyboard; a hidden draw has none", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const cards = await someCards(page);
  await show(page, { logCards: cards, ask: null });
  await logButton(page).click();
  await expect(logDrawer(page)).toBeVisible();
  // Once the drawer has slid in.
  await logDrawer(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const drawer = (await logDrawer(page).boundingBox())!;

  // Oldest first, the newest last (#877): SAE's hidden draw, which names no card, then LIO's discard naming both.
  const lines = logDrawer(page).locator("li");
  await expect(lines).toHaveCount(2);
  await expect(lines.nth(0)).toHaveText("SAE drew a card.");
  await expect(lines.nth(0).getByRole("button")).toHaveCount(0);
  await expect(logCards(page)).toHaveCount(2);
  const names = await logCards(page).allInnerTexts();
  for (const [i, name] of names.entries()) {
    await expect(logCards(page).nth(i)).toHaveAccessibleName(`${name}: open the card`);
    const b = (await logCards(page).nth(i).boundingBox())!;
    expect(b.height, name).toBeGreaterThanOrEqual(44);
    expect(b.width, name).toBeGreaterThanOrEqual(44);
    // Inside the drawer: a long name wraps the line rather than running off its edge.
    expect(b.x + b.width, name).toBeLessThanOrEqual(drawer.x + drawer.width + 0.5);
  }
  await shoot(page, testInfo, "log-card-names");

  // Tab from the log's list reaches the first card name; Enter opens the card, which takes the keyboard.
  await logDrawer(page).getByRole("list", { name: "Log entries" }).focus();
  await page.keyboard.press("Tab");
  await expect(logCards(page).first()).toBeFocused();
  await page.keyboard.press("Enter");
  const card = liftedCard(page);
  await expect(card).toHaveCount(1);
  await expect(page.getByRole("dialog", { name: names[0]! })).toBeVisible();
  await expect(card.getByRole("button")).toHaveText(["Close"]);
  await expect(card.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  await expectWhole(page, card);
  await shoot(page, testInfo, "log-card-open");

  // Escape closes it; the log drawer closed when the card opened, so the keyboard goes to the Log button.
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(logButton(page)).toBeFocused();

  // A tap on the second name opens that card; Close closes it.
  await logButton(page).click();
  await logCards(page).nth(1).click();
  await expect(page.getByRole("dialog", { name: names[1]! })).toBeVisible();
  await liftedCard(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(liftedCard(page)).toHaveCount(0);
});

test("with the log pinned at the side, it stays while its card is open, and the keyboard goes back to the name", async ({
  page,
}) => {
  // Only a large screen can pin the log, so the phone size checks it at the desktop size too.
  await page.setViewportSize({ width: 1280, height: 800 });
  await openCardsPage(page);
  await show(page, { logCards: await someCards(page), ask: null });
  await logButton(page).click();
  await logDrawer(page).locator(".game-drawer-pin").click();
  await logCards(page).first().focus();
  await page.keyboard.press("Enter");
  await expect(liftedCard(page)).toHaveCount(1);
  await expect(logDrawer(page)).toBeVisible();
  await expectWhole(page, liftedCard(page));
  await page.keyboard.press("Escape");
  await expect(liftedCard(page)).toHaveCount(0);
  await expect(logCards(page).first()).toBeFocused();
});

/** `card` lies wholly between the status strip and the hand strip, with no scrolling inside. */
async function expectWhole(page: Page, card: Locator): Promise<void> {
  const r = (await card.boundingBox())!;
  const top = (await page.locator(".game-top").boundingBox())!;
  const hand = (await page.getByTestId("hand").boundingBox())!;
  expect(r.y).toBeGreaterThanOrEqual(top.y + top.height - 0.5);
  expect(r.y + r.height).toBeLessThanOrEqual(hand.y + 0.5);
  expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
}
