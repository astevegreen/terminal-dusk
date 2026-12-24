// The whole hand in the strip and the Discard and Removed piles (#774; docs/design/screen-layout.md), run at both
// configured sizes (844x390 and 1280x800): with the largest hand the rules allow every card shows with no sideways
// scroll, each at least 44 px tall and wide, and a name too long for its card ends with "…"; each pile's button
// opens a sheet of its cards, which closes on Escape, on a tap outside and when something else opens, and a card in
// it opens as a hand card does. Screenshots of each size are saved in the test's output folder and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answerOnce, liftedCard, nextDecision, pileButton, pileSheet, playedTab, stripChips } from "./answer.ts";
import { box, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { tapNothing } from "./menu.ts";
import { startSixRegionGame } from "./start.ts";

/** The hand every scenario deals (packages/content: `handSize`), which no card or step adds to. */
const LARGEST_HAND = 8;
const LONG_NAME = "Intergovernmental Telecommunications Reorganisation Initiative of the Northern Member States";

/** Whether the element's content is wider than its box, so it would scroll sideways. */
const scrollsSideways = (locator: Locator): Promise<boolean> =>
  locator.evaluate((el) => el.scrollWidth > el.clientWidth);

test("the largest hand shows whole in the strip, with no sideways scroll, each card at least 44 px each way", async ({
  page,
}, testInfo) => {
  await startSixRegionGame(page);
  const viewport = page.viewportSize()!;
  const strip = page.getByTestId("hand");
  const chips = stripChips(page);
  await expect(chips).toHaveCount(LARGEST_HAND);

  const check = async (): Promise<void> => {
    for (const part of [strip, strip.locator(".strip-items"), strip.locator(".strip-cards")]) {
      expect(await scrollsSideways(part)).toBe(false);
    }
    // Every card, pile and button, each in full on the screen and none over the next.
    const parts = strip.locator(".strip-chip, .strip-pile, .strip-counts, .game-log-button, .game-mute-button");
    let right = 0;
    for (let i = 0; i < (await parts.count()); i++) {
      const b = await box(parts.nth(i));
      expect(b.left).toBeGreaterThanOrEqual(right - 0.5);
      right = b.right;
    }
    expect(right).toBeLessThanOrEqual(viewport.width + 0.5);
    const countsLeft = (await box(page.getByTestId("strip-counts"))).left;
    for (let i = 0; i < LARGEST_HAND; i++) {
      const b = await box(chips.nth(i));
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      // No card runs under the counts beside the strip, nor does its name run past the card.
      expect(b.right, `card ${i + 1} under the counts`).toBeLessThanOrEqual(countsLeft + 0.5);
      expect((await box(chips.nth(i).locator(".strip-chip-name"))).right).toBeLessThanOrEqual(b.right + 0.5);
    }
    await expectNoPageScroll(page);
  };
  await check();
  await expectTapTargets(page);
  await shoot(page, testInfo, "p4", "hand");

  // A name too long for its card is cut short with "…", inside the card, which stays the same size.
  const chip = chips.first();
  const before = await box(chip);
  const name = chip.locator(".strip-chip-name");
  await name.evaluate((el, text) => (el.textContent = text), LONG_NAME);
  const cut = await name.evaluate((el) => ({
    cut: el.scrollHeight > el.clientHeight,
    lines: getComputedStyle(el).getPropertyValue("-webkit-line-clamp"),
    overflow: getComputedStyle(el).overflow,
  }));
  expect(cut.cut).toBe(true);
  expect(Number(cut.lines)).toBeGreaterThan(0);
  expect(cut.overflow).toBe("hidden");
  // The lines it is clamped to all fit the card, so the "…" on the last of them is in sight.
  const after = await box(chip);
  const nameBox = await box(name);
  expect(after.width).toBeCloseTo(before.width, 0);
  expect(after.height).toBeCloseTo(before.height, 0);
  expect(nameBox.top).toBeGreaterThanOrEqual(after.top);
  expect(nameBox.bottom).toBeLessThanOrEqual(after.bottom);
  expect(nameBox.right).toBeLessThanOrEqual(after.right);
  const lineHeight = await name.evaluate((el) => Number.parseFloat(getComputedStyle(el).lineHeight));
  expect(nameBox.height).toBeLessThanOrEqual(lineHeight * Number(cut.lines) + 1);
  await check();
  await shoot(page, testInfo, "p4", "hand-long-name");
});

/** An open sheet lies between the banner and the strip, inside the screen. */
async function expectSheetPlaced(page: Page, sheet: Locator): Promise<void> {
  const viewport = page.viewportSize()!;
  const s = await box(sheet);
  expect(s.left).toBeGreaterThanOrEqual(0);
  expect(s.right).toBeLessThanOrEqual(viewport.width);
  expect(s.top).toBeGreaterThanOrEqual((await box(page.getByTestId("prompt"))).bottom - 0.5);
  expect(s.bottom).toBeLessThanOrEqual((await box(page.getByTestId("hand"))).top + 0.5);
}

test("an empty pile shows 0 and says so; its sheet closes on Escape, a tap outside and another opening", async ({
  page,
}, testInfo) => {
  await startSixRegionGame(page);
  const removed = pileButton(page, "removed");
  const sheet = pileSheet(page, "removed");
  await expect(removed.locator(".strip-pile-count")).toHaveText("0");
  await expect(sheet).toBeHidden();

  await removed.click();
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("The Removed pile is empty.");
  await expectSheetPlaced(page, sheet);
  await expectTapTargets(page);
  await shoot(page, testInfo, "p4", "removed-empty");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(removed).toBeFocused();

  // A tap outside, on nothing that takes the keyboard (the top strip's edge).
  await removed.click();
  await tapNothing(page);
  await expect(sheet).toBeHidden();
  await expect(removed).toBeFocused();

  // The other pile opening, then a card of the hand lifting: one thing at a time.
  await removed.click();
  await pileButton(page, "discard").click();
  await expect(sheet).toBeHidden();
  await expect(pileSheet(page, "discard")).toBeVisible();
  await stripChips(page).first().click();
  await expect(pileSheet(page, "discard")).toBeHidden();
  await expect(liftedCard(page)).toHaveCount(1);
  // And a pile opening drops the lifted card.
  await removed.click();
  await expect(liftedCard(page)).toHaveCount(0);
  await sheet.getByRole("button", { name: "Close", exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(removed).toBeFocused();
});

/** Answers decisions until the pile holds a card. */
async function untilPiled(page: Page): Promise<void> {
  const count = pileButton(page, "discard").locator(".strip-pile-count");
  for (let step = 0; step < 40; step++) {
    await nextDecision(page);
    if ((await count.innerText()) !== "0") return;
    await answerOnce(page);
  }
  throw new Error("nothing discarded within 40 steps");
}

test("a pile's sheet lists its cards; one opens as a hand card does; the keyboard reaches it and comes back", async ({
  page,
}, testInfo) => {
  // Game 775: game 774 until Medium began to score a lead card by its event (#1132), which put a card in play whose
  // tab lies over the Discard sheet's first card (a layout bug of its own, in docs/follow-ups.md's queue).
  await startSixRegionGame(page, 775);
  await untilPiled(page);
  const discard = pileButton(page, "discard");
  const sheet = pileSheet(page, "discard");
  const count = Number(await discard.locator(".strip-pile-count").innerText());

  // From the last card the arrow keys go on to the piles; Enter opens one and Escape closes it.
  await stripChips(page).last().focus();
  await page.keyboard.press("ArrowRight");
  await expect(discard).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await expect(sheet).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(discard).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(pileButton(page, "removed")).toBeFocused();

  await discard.click();
  const cards = sheet.locator(".pile-card");
  await expect(cards).toHaveCount(count);
  await expectSheetPlaced(page, sheet);
  await expectTapTargets(page);
  await shoot(page, testInfo, "p4", "discard");

  const name = await cards.first().locator(".strip-chip-name").innerText();
  await cards.first().click();
  await expect(sheet).toBeHidden();
  const lifted = liftedCard(page);
  await expect(lifted).toHaveCount(1);
  // The card only, with Close, which takes the keyboard (#775).
  await expect(lifted.getByRole("button")).toHaveText(["Close"]);
  await expect(lifted.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  await expect(lifted.locator(".hand-card-name")).toHaveText(name);
  await expect(lifted.locator(".card-player-text")).toBeVisible();
  await shoot(page, testInfo, "p4", "discard-card");
  await page.keyboard.press("Escape");
  await expect(lifted).toHaveCount(0);
  await expect(discard).toBeFocused();
});

/** Opens the Discard sheet on game 774, which has a card in play, and taps the sheet's first card (#1142). */
async function tapFirstDiscardWithCardInPlay(page: Page): Promise<void> {
  await startSixRegionGame(page, 774);
  // Answers until a card is on the Discard pile while another is in play, its folded tab above the strip: the
  // tab shows with no sheet open.
  const tab = playedTab(page);
  const count = pileButton(page, "discard").locator(".strip-pile-count");
  for (let step = 0; ; step++) {
    if (step === 60) throw new Error("no card in play with a discard within 60 steps");
    await nextDecision(page);
    if ((await count.innerText()) !== "0" && (await tab.isVisible())) break;
    await answerOnce(page);
  }
  await expect(tab).toBeVisible();
  const sheet = pileSheet(page, "discard");
  await pileButton(page, "discard").click();
  await expect(sheet).toBeVisible();
  // The tab does not lie over the sheet: the sheet's first card is the thing at its own middle, and it takes the tap.
  const first = sheet.locator(".pile-card").first();
  const b = await box(first);
  const topmost = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x!, y!)?.closest(".pile-card") !== null,
    [(b.left + b.right) / 2, (b.top + b.bottom) / 2],
  );
  expect(topmost, "the first card is under the played card's tab").toBe(true);
  await first.click({ timeout: 3000 });
  await expect(sheet).toBeHidden();
  await expect(liftedCard(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  // With the sheet shut the tab is back in view.
  await expect(tab).toBeVisible();
}

test("a card in play's tab never covers the Discard sheet's first card", async ({ page }) => {
  await tapFirstDiscardWithCardInPlay(page);
});

test.describe("at phone density 3", () => {
  test.use({ deviceScaleFactor: 3 });
  test("a card in play's tab never covers the Discard sheet's first card", async ({ page }) => {
    await tapFirstDiscardWithCardInPlay(page);
  });
});

test.describe("on a large screen", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });
  test("a card in play's tab never covers the Discard sheet's first card", async ({ page }) => {
    await tapFirstDiscardWithCardInPlay(page);
  });
});
