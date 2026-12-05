// A card always opens whole (#775), at 844x390 and at 1280x800, on the card face test page (cards/cards.tsx): every
// card of every era, open as the card in play with the action menu (its most buttons), lies wholly between the status
// strip and the hand strip, with no scrolling inside and every button at least 44 px; the same face opens from the
// hand, the Discard and Removed sheets, a log line (#775, part 2) and in play; the card in play stays open on a tap elsewhere, folds on Escape
// to a tab that opens it again, by keyboard too; it folds by itself for a placing and after "Intervene", and then no
// glowing country lies under it or its tab; for a realignment, the tab sits above the banner's "Stop realigning".
import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { countryButtons, liftedCard, pileButton, pileSheet, playedCard, playedTab, stripChips } from "./answer.ts";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);

/** The id of the card whose rules text is longest. */
const longestCard = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.longest);

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`775-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

test("every card of every era opens whole on screen, with no scrolling inside and buttons of at least 44 px", async ({
  page,
}) => {
  await openCardsPage(page);
  const problems = await page.evaluate(() => {
    const cardsPage = (window as unknown as { cardsPage: CardsPage }).cardsPage;
    const found: string[] = [];
    for (const { id, era } of cardsPage.cards) {
      cardsPage.show({ inPlay: [id], ask: "menu", era });
      const card = document.querySelector<HTMLElement>('[data-testid="played-card"]:not([hidden])');
      if (card === null) {
        found.push(`${id}: not open`);
        continue;
      }
      // With the exact rules text open (#918): the face at its biggest.
      const full = card.querySelector<HTMLDetailsElement>(".card-rules-full");
      if (full === null) found.push(`${id}: no Full rules control`);
      else {
        full.open = true;
        const s = full.querySelector("summary")!.getBoundingClientRect();
        if (s.height < 44 || s.width < 44) found.push(`${id}: Full rules is ${s.width}x${s.height}`);
      }
      const r = card.getBoundingClientRect();
      const top = Math.max(
        document.querySelector(".game-top")!.getBoundingClientRect().bottom,
        document.querySelector('[data-testid="prompt"]')?.getBoundingClientRect().bottom ?? 0,
      );
      const hand = document.querySelector('[data-testid="hand"]')!.getBoundingClientRect();
      if (r.top < top - 0.5 || r.bottom > hand.top + 0.5 || r.left < -0.5 || r.right > window.innerWidth + 0.5)
        found.push(
          `${id} (${era}): off the room, ${JSON.stringify({ top: r.top, bottom: r.bottom, room: [top, hand.top] })}`,
        );
      if (card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1)
        found.push(`${id} (${era}): scrolls inside, ${card.scrollHeight} > ${card.clientHeight}`);
      for (const button of card.querySelectorAll("button")) {
        const b = button.getBoundingClientRect();
        if (b.height < 44 || b.width < 44) found.push(`${id}: "${button.textContent}" is ${b.width}x${b.height}`);
      }
    }
    return { found, count: cardsPage.cards.length };
  });
  expect(problems.count, "the first deck's cards").toBeGreaterThan(50);
  expect(problems.found).toEqual([]);
});

/** The face of the open card, without its buttons. */
const faceOf = (card: Locator): Promise<string> =>
  card.locator(".card-face").evaluate((face) => {
    const copy = face.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".lifted-choices, .card-close-row").forEach((b) => b.remove());
    return copy.outerHTML;
  });

test("the same face opens from the hand, the Discard sheet, the Removed sheet, a log line and in play", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const card = await longestCard(page);
  await show(page, { hand: [card], discard: [card], removed: [card], inPlay: [], ask: null, logCards: [card] });
  await stripChips(page).first().click();
  const fromHand = await faceOf(liftedCard(page));
  await expect(liftedCard(page).getByRole("button")).toHaveText(["Close"]);
  await shoot(page, testInfo, "hand-card");
  await liftedCard(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(liftedCard(page)).toHaveCount(0);
  await expect(stripChips(page).first()).toBeFocused();
  for (const pile of ["discard", "removed"] as const) {
    await pileButton(page, pile).click();
    await pileSheet(page, pile).locator(".pile-card").first().click();
    expect(await faceOf(liftedCard(page)), pile).toBe(fromHand);
    await page.keyboard.press("Escape");
    await expect(liftedCard(page)).toHaveCount(0);
  }
  // A card name in the log (#775): the same face, with Close only.
  await page.locator(".game-log-button").click();
  await page.getByRole("dialog", { name: "Game log" }).locator(".log-card").click();
  expect(await faceOf(liftedCard(page)), "log").toBe(fromHand);
  await expect(liftedCard(page).getByRole("button")).toHaveText(["Close"]);
  await page.keyboard.press("Escape");
  await expect(liftedCard(page)).toHaveCount(0);
  await show(page, { inPlay: [card], ask: "menu" });
  expect(await faceOf(playedCard(page))).toBe(fromHand);
});

test("the card in play: open on a tap elsewhere, folded by Escape to its tab, opened again by tap or keyboard", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const card = await longestCard(page);
  await show(page, { inPlay: [card], ask: "order" });
  const name = await playedCard(page).locator(".hand-card-name").innerText();
  await expect(page.getByRole("dialog", { name })).toBeVisible();
  await expect(playedCard(page).getByRole("button")).toHaveText(["Event first", "Points first"]);
  await show(page, { ask: "menu" });
  await expect(playedCard(page).getByRole("button")).toHaveText([
    "Place influence",
    "Intervene",
    "Realign",
    "Tech race",
    "Leave the points unspent",
  ]);
  await shoot(page, testInfo, "card-in-play");

  // A tap elsewhere leaves it open.
  await page.getByTestId("status-bar").click();
  await expect(playedCard(page)).toHaveCount(1);

  // Escape folds it to its tab, named for the screen reader, which takes the keyboard; Enter opens it again.
  await playedCard(page).getByRole("button").first().focus();
  await page.keyboard.press("Escape");
  await expect(playedCard(page)).toHaveCount(0);
  const tabName = playedTab(page).getByRole("button", { name: `${name}, the card in play: open it` });
  await expect(tabName).toBeFocused();
  await expectTapTargets(playedTab(page));
  await expectClearOf(page, playedTab(page));
  await shoot(page, testInfo, "card-tab");
  // ("Whole map" took the keyboard to check the map; back on the tab.)
  await tabName.focus();
  await page.keyboard.press("Enter");
  await expect(playedCard(page)).toHaveCount(1);
  const buttons = playedCard(page).getByRole("button");
  await expect(buttons.first()).toBeFocused();
  // Tab goes through its buttons.
  await page.keyboard.press("Tab");
  await expect(buttons.nth(1)).toBeFocused();

  // A tap on the tab opens it too.
  await page.keyboard.press("Escape");
  await tabName.click();
  await expect(playedCard(page)).toHaveCount(1);
});

test("for countries it folds by itself, and no glowing country lies under the card or its tab", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const card = await longestCard(page);

  // A placing: folded from the start, with every country glowing.
  await show(page, { inPlay: [card], ask: "place" });
  await expect(playedCard(page)).toHaveCount(0);
  await expect(playedTab(page)).toBeVisible();
  await expect(countryButtons(page).first()).toBeVisible();
  await shoot(page, testInfo, "placing");
  await expectClearOf(page, playedTab(page));

  // "Intervene": folded, with Cancel on the tab; Cancel goes back to the actions, with nothing sent.
  await show(page, { ask: "menu" });
  await expect(countryButtons(page)).toHaveCount(0);
  await playedCard(page).getByRole("button", { name: "Intervene", exact: true }).click();
  await expect(playedCard(page)).toHaveCount(0);
  await expect(playedTab(page).getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await expect(countryButtons(page).first()).toBeVisible();
  await expectTapTargets(playedTab(page));
  await expectClearOf(page, playedTab(page));
  await shoot(page, testInfo, "intervene");
  await playedTab(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(playedCard(page)).toHaveCount(1);
  await expect(countryButtons(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.answers)).toEqual([]);
});

test('for a realignment, the tab sits above "Stop realigning" over the hand and leaves it free to tap', async ({
  page,
}) => {
  await openCardsPage(page);
  await show(page, { inPlay: [await longestCard(page)], ask: "realign" });
  await expect(playedCard(page)).toHaveCount(0);
  await expect(playedTab(page)).toBeVisible();
  const tab = (await playedTab(page).boundingBox())!;
  const answers = page.getByTestId("decision").getByRole("button");
  await expect(answers).toHaveText(["Stop realigning"]);
  for (const answer of await answers.all()) {
    expect((await answer.boundingBox())!.y).toBeGreaterThanOrEqual(tab.y + tab.height);
    await answer.click({ trial: true, timeout: 2_000 });
  }
  await expectClearOf(page, playedTab(page));

  // A card lifted from the hand meanwhile opens above the tab, which stays in reach.
  await stripChips(page).first().click();
  await expect(liftedCard(page)).toBeVisible();
  const lifted = (await liftedCard(page).boundingBox())!;
  const tabNow = (await playedTab(page).boundingBox())!;
  expect(lifted.y + lifted.height).toBeLessThanOrEqual(tabNow.y + 1);
  await expect(playedTab(page)).toBeVisible();
});

test("in a game with no map, the card in play still opens whole and folds to a full-height tab", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { noMap: true, inPlay: [await longestCard(page)], ask: "menu" });
  await expect(page.locator(".game.game-no-map")).toHaveCount(1);
  const card = playedCard(page);
  await card.locator(".card-rules-full > summary").click();
  await expect(card.locator(".hand-card-rules")).toBeVisible();
  expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await expectTapTargets(card);
  await card.getByRole("button", { name: "Intervene", exact: true }).click();
  await expect(playedTab(page)).toBeVisible();
  await expectTapTargets(playedTab(page));
  expect((await playedTab(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

/** Every button in `where` is at least 44 px each way. */
async function expectTapTargets(where: Locator): Promise<void> {
  for (const button of await where.getByRole("button").all()) {
    const b = (await button.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.width).toBeGreaterThanOrEqual(44);
  }
}

/** The glowing countries whose markers overlap `cover`. */
async function countriesUnder(page: Page, cover: Locator): Promise<string[]> {
  const c = (await cover.boundingBox())!;
  const under: string[] = [];
  for (const country of await countryButtons(page).all()) {
    const b = await country.boundingBox();
    if (b === null || b.width === 0) continue;
    const overlaps = b.x < c.x + c.width && c.x < b.x + b.width && b.y < c.y + c.height && c.y < b.y + b.height;
    if (overlaps) under.push((await country.getAttribute("data-choice")) ?? "?");
  }
  return under;
}

/**
 * At "Whole map", no glowing country lies under `cover` once the map has fitted itself to the room the tab leaves it
 * (docs/design/screen-layout.md, Decision 6: the bottom edge never covers a country at "Whole map").
 */
async function expectClearOf(page: Page, cover: Locator): Promise<void> {
  await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(() => countriesUnder(page, cover)).toEqual([]);
}
