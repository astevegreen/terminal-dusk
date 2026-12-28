// Card buttons and the points prompt show the points a play will really give (#914), at 844x390 and 1280x800 on the
// card test page (cards/cards.tsx, the real game view on the six-region map): with Desert Storm Coalition's -1 in
// force for LIO, a card in LIO's hand shows its points now on its chip, underlined, with why on a hover; the open card
// says "Points now 1: 2, -1 Desert Storm Coalition" and its points button gives the same number; with a ready Unified
// command, "+1 Unified command" the same way; the card with the longest text still opens whole with that line.
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import type { AbilityState, ActiveModifier, Side } from "@terminal-dusk/engine";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { liftedCard, stripChips } from "./answer.ts";
import { test as frozenTest } from "./frozenDeck.ts";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);
const longestCard = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.longest);

/** Desert Storm Coalition's modifier, as if it took 1 off LIO's points this turn. */
const desertStorm: ActiveModifier = {
  source: "e1-lio-006",
  mod: { hook: "opsValue", side: "lio", add: -1 },
  expires: { kind: "turnEnd", turn: 1 },
};
/** LIO with a ready Unified command of +1, so its next card played for points counts 1 more. */
const commandReady: Record<Side, AbilityState> = {
  lio: { id: "unifiedCommand", bonus: 1, ready: true, used: 0 },
  sae: { id: "resilientInstitutions", perTurn: 1, used: 0 },
};

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`914-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

/** The printed points of each chip in the hand, before anything changes them, with the first worth 2 or more. */
async function cardWorthTwo(page: Page): Promise<{ index: number; printed: number }> {
  const texts = await stripChips(page).locator(".strip-chip-points").allTextContents();
  const index = texts.findIndex((t) => Number(t) >= 2);
  expect(index, "a card in LIO's hand worth 2 points or more").toBeGreaterThanOrEqual(0);
  return { index, printed: Number(texts[index]) };
}

const spendText = (n: number): string => `Play for ${n} point${n === 1 ? "" : "s"}`;

// On the frozen deck (frozenDeck.ts), so a card batch cannot take away or change the card named below.
frozenTest(
  "with Desert Storm Coalition's -1 in force, the chip, the open card and its points button give the points now",
  async ({ page }, testInfo) => {
    await openCardsPage(page);
    // A card of LIO's own worth 2: the seeded hand's first such card can be SAE's, whose points button says more (#1106).
    await show(page, { ask: "play", modifiers: [], hand: ["e1-lio-010"] });
    const { index, printed } = await cardWorthTwo(page);
    await show(page, { ask: "play", modifiers: [desertStorm] });
    const now = printed - 1;
    const why = `${printed}, -1 Desert Storm Coalition`;
    const chip = stripChips(page).nth(index);
    const points = chip.locator(".strip-chip-points");
    await expect(points).toHaveText(String(now));
    await expect(points).toHaveAttribute("data-changed", "true");
    await expect(points).toHaveAttribute("title", `${now}: ${why}`);
    await expect(points).toHaveCSS("text-decoration-line", "underline");
    await expect(chip).toHaveAttribute("aria-label", new RegExp(`, ${now} points? \\(${why}\\), `));
    await chip.click();
    const open = liftedCard(page);
    const line = open.getByTestId("points-why");
    await expect(line).toHaveText(`Points now ${now}: ${why}`);
    await expect(line).toBeInViewport({ ratio: 1 });
    await expect(open.getByRole("button", { name: spendText(now), exact: true })).toBeVisible();
    await shoot(page, testInfo, "desert-storm");
  },
);

test("with a ready Unified command, the card's points are 1 more, and the card with the longest text still opens whole", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const longest = await longestCard(page);
  await show(page, { ask: "play", modifiers: [], hand: [longest] });
  const printed = Number(await stripChips(page).first().locator(".strip-chip-points").textContent());
  await show(page, { ask: "play", modifiers: [], abilities: commandReady, hand: [longest] });
  const now = printed + 1;
  await expect(stripChips(page).first().locator(".strip-chip-points")).toHaveText(String(now));
  await stripChips(page).first().click();
  const open = liftedCard(page);
  await expect(open.getByTestId("points-why")).toHaveText(`Points now ${now}: ${printed}, +1 Unified command`);
  await expect(open.getByRole("button", { name: spendText(now) }).first()).toBeVisible();
  const fits = await open.evaluate((card) => {
    const r = card.getBoundingClientRect();
    const hand = document.querySelector('[data-testid="hand"]')!.getBoundingClientRect();
    return {
      onScreen: r.top >= -0.5 && r.bottom <= hand.top + 0.5 && r.left >= -0.5 && r.right <= window.innerWidth + 0.5,
      scrolls: card.scrollHeight > card.clientHeight + 1,
    };
  });
  expect(fits).toEqual({ onScreen: true, scrolls: false });
  await shoot(page, testInfo, "unified-command");
});
