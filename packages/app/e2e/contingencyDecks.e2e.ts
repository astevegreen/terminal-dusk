// The three Contingency decks on the hand strip and a draw turning its card over (#888, step 4 of #883), at 844x390 and
// 1280x800, on the real game view (e2e/moves/): the stacks sit at the strip's left end before the cards, each with its
// cards left, and the whole hand still shows with no sideways scroll and every tap target at least 44 px; a draw flies its
// card to the middle with its number large and what it decided, the stack's count drops, and the card lands; a reshuffle
// shows on its stack and resets its count; a tap on a stack lists the cards left and drawn. At Instant nothing flies.
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { box, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import type { MovesPage } from "./moves/moves.tsx";

async function openMoves(page: Page, speed: string | null): Promise<void> {
  if (speed !== null) await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/moves/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

type Call = { draw: [string, number] | [string, number, string] } | { setLeft: [string, number[]] };
const call = (page: Page, what: Call): Promise<void> =>
  page.evaluate((c) => {
    const moves = (window as unknown as { movesPage: MovesPage }).movesPage;
    if ("draw" in c) moves.draw(c.draw[0] as never, c.draw[1], c.draw[2] as never);
    else moves.setLeft(c.setLeft[0] as never, c.setLeft[1]);
  }, what);

const count = (page: Page, deck: string) => page.getByTestId(`deck-count-${deck}`);
const drawCard = (page: Page) => page.getByTestId("deck-draw");

/** The hand strip fits: the stacks first, then every card, piles and buttons, in order, none over the next, no scroll. */
async function expectStripFits(page: Page): Promise<void> {
  const viewport = page.viewportSize()!;
  const strip = page.getByTestId("hand");
  for (const part of [strip, strip.locator(".strip-items"), strip.locator(".strip-cards")])
    expect(await part.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(false);
  const parts = strip.locator(
    ".strip-deck, .strip-chip, .strip-pile, .strip-counts, .game-log-button, .game-mute-button",
  );
  expect(await parts.count()).toBeGreaterThanOrEqual(3 + 7);
  let right = 0;
  for (let i = 0; i < (await parts.count()); i++) {
    const b = await box(parts.nth(i));
    expect(b.left, `item ${i} over the one before`).toBeGreaterThanOrEqual(right - 0.5);
    // The counts are text, not a tap target; every button is at least 44 px each way.
    if ((await parts.nth(i).evaluate((el) => el.tagName)) === "BUTTON") {
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
    right = b.right;
  }
  expect(right).toBeLessThanOrEqual(viewport.width + 0.5);
  const first = await box(strip.locator(".strip-deck").first());
  const chip = await box(strip.locator(".strip-chip").first());
  expect(first.right).toBeLessThanOrEqual(chip.left + 0.5);
  await expectNoPageScroll(page);
}

async function picture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await shoot(page, testInfo, "888", name);
  const dir = process.env["SHOTS_DIR"];
  if (dir !== undefined) await page.screenshot({ path: `${dir}/888-${name}-${page.viewportSize()!.width}.png` });
}

test("the three stacks sit at the strip's left end with their cards left, and the strip still fits", async ({
  page,
}, testInfo) => {
  await openMoves(page, null);
  const stacks = page.locator(".strip-deck");
  await expect(stacks).toHaveCount(3);
  await expect(stacks.nth(0)).toHaveAttribute("data-deck", "lio");
  await expect(stacks.nth(1)).toHaveAttribute("data-deck", "sae");
  await expect(stacks.nth(2)).toHaveAttribute("data-deck", "world");
  // Turn 1's first frame: the opening's bid set one card of each side's deck aside (#1073), and none of the World's.
  const left = { lio: "5", sae: "5", world: "6" };
  for (const [deck, cards] of Object.entries(left)) await expect(count(page, deck)).toHaveText(cards);
  await expectStripFits(page);
  await expectTapTargets(page);
  await picture(page, testInfo, "stacks");
});

test("a draw flies its card to the middle with its number and what it decided, the count drops, and the card lands", async ({
  page,
}, testInfo) => {
  await openMoves(page, "normal");
  await call(page, { draw: ["lio", 4] });
  const card = drawCard(page);
  await expect(card).toBeVisible();
  await expect(page.getByTestId("deck-draw-number")).toHaveText("4");
  await expect(page.getByTestId("deck-draw-decided")).toHaveText("the attempt succeeds");
  await expect(count(page, "lio")).toHaveText("4");
  await expect(count(page, "sae")).toHaveText("5");
  // In the middle of the screen, clear of the hand strip, while the strip still fits.
  await expect(async () => {
    const viewport = page.viewportSize()!;
    const shown = await box(card);
    const strip = await box(page.getByTestId("hand"));
    expect(shown.left).toBeGreaterThanOrEqual(0);
    expect(shown.right).toBeLessThanOrEqual(viewport.width);
    expect(shown.bottom).toBeLessThanOrEqual(strip.top + 1);
    expect(Math.abs((shown.left + shown.right) / 2 - viewport.width / 2)).toBeLessThan(viewport.width * 0.2);
  }).toPass({ timeout: 4000 });
  await expectStripFits(page);
  await picture(page, testInfo, "draw");
  // It lands, the move goes on, and the count stays down.
  await expect(card).toHaveCount(0, { timeout: 6000 });
  await expect(count(page, "lio")).toHaveText("4");
  await expectStripFits(page);
});

test("a World deck draw from a rival's card names the World deck and why, on the card and in its log line (#923)", async ({
  page,
}, testInfo) => {
  await openMoves(page, "normal");
  await call(page, { draw: ["world", 4, "lio"] });
  const card = drawCard(page);
  await expect(card).toBeVisible();
  await expect(page.getByTestId("deck-draw-deck")).toHaveText("World deck");
  await expect(page.getByTestId("deck-draw-why")).toHaveText("because SAE played LIO's card");
  await expect(page.getByTestId("deck-draw-number")).toHaveText("4");
  // The reason fits on the card, and the card on the screen, clear of the hand strip.
  await expect(async () => {
    const viewport = page.viewportSize()!;
    const shown = await box(card);
    const why = await box(page.getByTestId("deck-draw-why"));
    const strip = await box(page.getByTestId("hand"));
    expect(shown.left).toBeGreaterThanOrEqual(0);
    expect(shown.right).toBeLessThanOrEqual(viewport.width);
    expect(shown.bottom).toBeLessThanOrEqual(strip.top + 1);
    expect(why.left).toBeGreaterThanOrEqual(shown.left - 0.5);
    expect(why.right).toBeLessThanOrEqual(shown.right + 0.5);
  }).toPass({ timeout: 4000 });
  // The draw's log line, shown on the screen while its beat plays (this page keeps no log of its own; logEntry.test.ts
  // and eventPresentation.test.ts prove the drawer's line is the same).
  await expect(page.getByTestId("beat-line")).toHaveText(
    "A contingency was drawn from the World deck, because SAE played LIO's card: 4.",
  );
  await picture(page, testInfo, "923-world-draw");
});

test("a draw from the deck its card names shows no reason, on the card or in its log line (#923)", async ({ page }) => {
  await openMoves(page, "normal");
  await call(page, { draw: ["lio", 4] });
  await expect(page.getByTestId("deck-draw-deck")).toHaveText("LIO Contingency deck");
  await expect(page.getByTestId("deck-draw-why")).toHaveCount(0);
  await expect(page.getByTestId("beat-line")).toHaveText("A contingency was drawn from the LIO Contingency deck: 4.");
});

test("a reshuffle shows on its stack and resets its count", async ({ page }) => {
  // Slow: the shuffle exists only for its beat, and at Normal (0.7 s) it can fall between two of the assertion's
  // checks, which come up to a second apart.
  await openMoves(page, "slow");
  await call(page, { setLeft: ["sae", [1, 2, 3]] });
  await expect(count(page, "sae")).toHaveText("3");
  await call(page, { draw: ["sae", 3] });
  await expect(count(page, "sae")).toHaveText("2");
  await expect(page.getByTestId("deck-shuffle")).toBeVisible({ timeout: 6000 });
  await expect(count(page, "sae")).toHaveText("6");
  await expect(page.getByTestId("deck-shuffle")).toHaveCount(0, { timeout: 4000 });
  await expect(count(page, "sae")).toHaveText("6");
  await expectStripFits(page);
});

test("a tap on a stack lists the cards left and the cards drawn, and Escape closes it", async ({ page }) => {
  await openMoves(page, null);
  await call(page, { setLeft: ["world", [2, 5, 6]] });
  const stack = page.getByTestId("deck-world");
  await stack.click();
  const list = page.getByTestId("deck-list");
  await expect(list).toBeVisible();
  await expect(page.getByTestId("deck-left")).toHaveText("3 cards left: 2, 5, 6");
  await expect(page.getByTestId("deck-drawn")).toHaveText("Drawn since the last shuffle: 1, 3, 4");
  const shown = await box(list);
  const strip = await box(page.getByTestId("hand"));
  expect(shown.bottom).toBeLessThanOrEqual(strip.top + 1);
  expect(shown.left).toBeGreaterThanOrEqual(0);
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(stack).toBeFocused();
});

test("at Instant a draw shows no card, only the stack's new count", async ({ page }) => {
  await openMoves(page, null);
  await call(page, { draw: ["lio", 4] });
  await expect(count(page, "lio")).toHaveText("4");
  await expect(drawCard(page)).toHaveCount(0);
  await expectStripFits(page);
});

test("with reduced motion a draw shows no card either", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMoves(page, "normal");
  await call(page, { draw: ["lio", 4] });
  await expect(count(page, "lio")).toHaveText("4");
  await expect(drawCard(page)).toHaveCount(0);
});
