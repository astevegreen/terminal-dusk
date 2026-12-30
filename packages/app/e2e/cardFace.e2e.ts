// A card always opens whole (#775), at 844x390 and at 1280x800, on the card face test page (cards/cards.tsx): every
// card of every era, open as the card in play with the action menu (its most buttons), lies wholly between the status
// strip and the hand strip, with no scrolling inside and every button (and Full rules, open, #918) at least 44 px; the same face opens from the
// hand, the Discard and Removed sheets, a log line (#775, part 2) and in play; the card in play stays open on a tap elsewhere, folds on Escape
// to a tab that opens it again, by keyboard too; it folds by itself for a placing and after "Intervene", and then no
// glowing country lies under it or its tab; for a realignment, the tab sits above the banner's "Stop realigning".
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import type { CardsPage } from "./cards/cards.tsx";
import { longestCard, openCardsPage, shoot, show } from "./cardsPage.ts";
import {
  countryButtons,
  liftedCard,
  pileButton,
  pileSheet,
  playedCard,
  playedTab,
  questionOf,
  stripChips,
} from "./answer.ts";
import { logButton, tapNothing } from "./menu.ts";
import { movedBetween } from "./states/compareBoxes.ts";
import { closeLifted } from "./states/era1Views.ts";
import { ERA_THEMES, inTheme } from "./states/laterEraStates.ts";
import { liftedBox } from "./states/replaySteps.ts";
import { checkState, finish, newRun } from "./states/stateChecks.ts";
import type { Box } from "./states/stateChecks.ts";

/**
 * Opens `card` as the card in play and measures its face with both disclosures closed (as it first opens), then with
 * History open (#1106) and with Full rules open (#918: the face at its biggest): whole between the status strip and the
 * hand strip, nothing scrolling inside or cut off, every button and summary at least 44 px. Every card has a player
 * text (#917) and a history note. Runs in the page, so it uses nothing outside.
 */
function measureCard({ id, era }: { id: string; era: string }): string[] {
  const cardsPage = (window as unknown as { cardsPage: CardsPage }).cardsPage;
  const found: string[] = [];
  cardsPage.show({ inPlay: [id], ask: "menu", era });
  const card = document.querySelector<HTMLElement>('[data-testid="played-card"]:not([hidden])');
  if (card === null) return [`${id}: not open`];
  const top = Math.max(
    document.querySelector(".game-top")!.getBoundingClientRect().bottom,
    document.querySelector('[data-testid="prompt"]')?.getBoundingClientRect().bottom ?? 0,
  );
  const hand = document.querySelector('[data-testid="hand"]')!.getBoundingClientRect();
  const full = card.querySelector<HTMLDetailsElement>(".card-rules-full")!;
  const history = card.querySelector<HTMLDetailsElement>(".card-history")!;
  const cut = (how: string): string[] =>
    [...card.querySelectorAll<HTMLElement>("summary, p, li, .card-era, .hand-card-name")]
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${id} (${how}): "${el.textContent}" is cut off`);
  const taps = (how: string): string[] =>
    [...card.querySelectorAll("button, summary")]
      .map((button) => ({ text: button.textContent, b: button.getBoundingClientRect() }))
      .filter(({ b }) => b.height < 44 || b.width < 44)
      .map(({ text, b }) => `${id} (${how}): "${text}" is ${b.width}x${b.height}`);
  for (const [how, disclosure] of [
    ["closed", null],
    ["History open", history],
    ["Full rules open", full],
  ] as const) {
    history.open = disclosure === history;
    full.open = disclosure === full;
    const r = card.getBoundingClientRect();
    if (r.top < top - 0.5 || r.bottom > hand.top + 0.5 || r.left < -0.5 || r.right > window.innerWidth + 0.5)
      found.push(
        `${id} (${era}, ${how}): off the room, ${JSON.stringify({ top: r.top, bottom: r.bottom, room: [top, hand.top] })}`,
      );
    if (card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1)
      found.push(`${id} (${era}, ${how}): scrolls inside, ${card.scrollHeight} > ${card.clientHeight}`);
    found.push(...taps(how), ...cut(how));
  }
  return found;
}

test("every card of every era opens whole on screen, with no scrolling inside and buttons of at least 44 px", async ({
  page,
}) => {
  await openCardsPage(page);
  const cards = await page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.cards);
  const found: string[] = [];
  for (const { id, era } of cards) found.push(...(await page.evaluate(measureCard, { id, era })));
  const problems = { found, count: cards.length };
  expect(problems.count, "the first deck's cards").toBeGreaterThan(50);
  expect(problems.found).toEqual([]);
});

test("History and Full rules open one at a time, by click and keyboard, and keep their places (#1106)", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  await show(page, { inPlay: [await longestCard(page)], ask: "menu" });
  const card = playedCard(page);
  const history = card.locator(".card-history > summary");
  const full = card.locator(".card-rules-full > summary");
  const note = card.locator(".card-history-text");
  const exact = card.locator(".hand-card-rules");
  await expect(card.locator(".card-era")).toBeVisible();
  await expect(note).toBeHidden();
  await expect(exact).toBeHidden();
  // Their places beside the picture: the face grows wider, and its picture narrower, for the rules text.
  const places = async () => {
    const body = (await card.locator(".card-body").boundingBox())!;
    return [await history.boundingBox(), await full.boundingBox()].map((b) => [body.x + body.width - b!.x, b!.width]);
  };
  const before = await places();
  // History ends where Full rules starts, or before (measured from the row's right end).
  expect(before[0]![0]! - before[0]![1]!).toBeGreaterThanOrEqual(before[1]![0]! - 0.5);
  await shoot(page, testInfo, 1106, "face-closed");

  await history.click();
  await expect(note).toBeVisible();
  await expect(exact).toBeHidden();
  expect(await places()).toEqual(before);
  await shoot(page, testInfo, 1106, "history-open");

  // The keyboard: Tab goes from History to Full rules, and Enter opens it, which closes History.
  await history.focus();
  await page.keyboard.press("Tab");
  await expect(full).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(exact).toBeVisible();
  await expect(note).toBeHidden();
  expect(await places()).toEqual(before);
  await shoot(page, testInfo, 1106, "rules-open");

  await page.keyboard.press("Space");
  await expect(exact).toBeHidden();
  await expect(note).toBeHidden();

  // A card with badges says them in words, under a name of its own for a screen reader.
  await show(page, { inPlay: ["e2-lio-013"] });
  await expect(card.getByRole("list", { name: "Badges" }).getByRole("listitem").first()).toBeVisible();
  await shoot(page, testInfo, 1106, "badges");
});

// The shipped deck's longest cards, opened whole from the log as replayEras.e2e.ts opens them, which plays the frozen
// deck: each era's in its own theme with its text whole and its tap targets large, and Era 1's in every theme with the
// same left edge, width and bottom edge (#785).
test("each era's longest card opens whole from the log in its theme, and Era 1's keeps its edges in every theme", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const longest = await page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.longestOf);
  const eras = ["era-1", "era-2", "era-3"] as const;
  const run = newRun("longest-cards");
  const openFromLog = async (card: string, era: (typeof eras)[number]): Promise<void> => {
    await show(page, { era, gameEra: era, inPlay: [], ask: null, logCards: [card] });
    const log = page.getByRole("dialog", { name: "Game log" });
    if (!(await log.isVisible())) await logButton(page).click();
    await log.locator(".log-card").click();
    await expect(liftedCard(page)).toHaveCount(1);
  };
  const sameCard: Record<string, { card: Box }> = {};
  for (const [index, theme] of ERA_THEMES.entries()) {
    const era = eras[index]!;
    await openFromLog(longest[era]!, era);
    await expect(page.locator(".game")).toHaveAttribute("data-theme", theme);
    await checkState(page, testInfo, run, inTheme(theme, "longest card text opened whole"));
    await closeLifted(page);
    await openFromLog(longest["era-1"]!, era);
    const card = await liftedBox(page);
    const top = (await page.locator(".game-top").boundingBox())!;
    expect
      .soft(card.y, `${theme}: the card opened whole starts below the status strip`)
      .toBeGreaterThanOrEqual(Math.floor(top.y + top.height));
    sameCard[theme] = { card };
    await closeLifted(page);
  }
  const edges = Object.fromEntries(
    Object.entries(sameCard).map(([t, { card }]) => [t, { card: { ...card, y: card.y + card.height, height: 0 } }]),
  );
  expect.soft(movedBetween(edges), "the card's left edge, width and bottom edge (as y)").toEqual([]);
  await finish(
    testInfo,
    run,
    ERA_THEMES.map((theme) => inTheme(theme, "longest card text opened whole")),
  );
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
  await shoot(page, testInfo, 775, "hand-card");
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
  await show(page, { inPlay: [card], ask: "menu", spend: "printed" });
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
  // The question reads in full in the thin banner, on one line: the banner keeps its usual height over the map.
  const question = questionOf(page);
  await expect(question).toHaveText(/before or after your points\? After, a tech race cancels it\.$/);
  await expect(question).toBeInViewport({ ratio: 1 });
  const lines = await question.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  });
  expect(lines).toBe(1);
  await shoot(page, testInfo, 1108, "event-order-question");
  await show(page, { ask: "menu" });
  await expect(playedCard(page).getByRole("button")).toHaveText([
    "Place influence",
    "Intervene",
    "Realign",
    "Tech race",
    "Leave the points unspent",
  ]);
  await shoot(page, testInfo, 775, "card-in-play");

  // A tap elsewhere leaves it open.
  await tapNothing(page);
  await expect(playedCard(page)).toHaveCount(1);

  // A piece of the strip saying what it means folds it, as anything else opening does; its tab opens it again.
  await page.getByRole("button", { name: "What does Escalation mean?" }).click();
  await expect(page.getByRole("dialog", { name: "Escalation" })).toBeVisible();
  await expect(playedCard(page)).toHaveCount(0);
  await playedTab(page).getByRole("button").click();
  await expect(playedCard(page)).toHaveCount(1);
  await expect(page.getByRole("dialog", { name: "Escalation" })).toBeHidden();

  // Escape folds it to its tab, named for the screen reader, which takes the keyboard; Enter opens it again.
  await playedCard(page).getByRole("button").first().focus();
  await page.keyboard.press("Escape");
  await expect(playedCard(page)).toHaveCount(0);
  const tabName = playedTab(page).getByRole("button", { name: `${name}, the card in play: open it` });
  await expect(tabName).toBeFocused();
  // Folded, the thin banner says where the choices went (playtest round 1); open, it says nothing more.
  await expect(questionOf(page)).toContainText("Your choices are on the card in play.");
  await expectTapTargets(playedTab(page));
  await expectClearOf(page, playedTab(page));
  await shoot(page, testInfo, 775, "card-tab");
  // ("Whole map" took the keyboard to check the map; back on the tab.)
  await tabName.focus();
  await page.keyboard.press("Enter");
  await expect(playedCard(page)).toHaveCount(1);
  await expect(questionOf(page)).not.toContainText("Your choices are on the card in play.");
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
  await shoot(page, testInfo, 775, "placing");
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
  await shoot(page, testInfo, 775, "intervene");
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
  await show(page, { noMap: true, inPlay: [await longestCard(page)], ask: "menu", spend: "printed" });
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
