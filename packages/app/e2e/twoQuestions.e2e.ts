// A card that asks each side its own question (#1106, P1), at 844x390 and at 1280x800 on the card test page
// (cards/cards.tsx), with the made-up card of the two-questions deck: each side reads its own question and its own
// lines under Yes and No, nothing of the rival's, the decision card fits between the strips with no scroll, and the
// card opened from it shows the whole rules text, both questions.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import type { CardsPage } from "./cards/cards.tsx";
import { shoot } from "./cardsPage.ts";
import { playFrozenDeck } from "./frozenDeck.ts";

const CARD = "test-two-questions";

const SIDES = [
  {
    side: "lio",
    ask: "bothLio",
    question: "LIO, Test AI Race: Publish the models?",
    yes: "LIO (you) spends 2 points on one action.",
    no: "LIO (you) keeps the models closed.",
    rivals: ["Copy them?", "published, the score"],
  },
  {
    side: "sae",
    ask: "bothSae",
    question: "SAE, Test AI Race: Copy them?",
    yes: "If LIO (your rival) published",
    no: "SAE (you) spends 1 point on actions.",
    rivals: ["Publish the models?", "keeps the models closed"],
  },
] as const;

/** Whether `el` lies inside the window with nothing to scroll to. */
const whole = (el: Locator): Promise<boolean> =>
  el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const inWindow = r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
    return inWindow && node.scrollHeight <= node.clientHeight + 1;
  });

async function ask(page: Page, side: (typeof SIDES)[number]): Promise<Locator> {
  await page.evaluate(
    ([ask, human, asking]) =>
      (window as unknown as { cardsPage: CardsPage }).cardsPage.show({ ask, human, asking, hand: [] }),
    [side.ask, side.side, CARD] as const,
  );
  return page.getByTestId("decision").locator(".decision-card");
}

for (const side of SIDES)
  test(`${side.side.toUpperCase()} reads its own question and lines, and nothing of the rival's`, async ({
    page,
  }, testInfo) => {
    const wasServed = await playFrozenDeck(page, "twoQuestionsDeck.ts");
    await page.goto("/e2e/cards/index.html");
    await expect(page.getByTestId("hand")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    wasServed();
    const card = await ask(page, side);
    await expect(page.getByTestId("prompt")).toContainText(side.question);
    const [yes, no] = [card.getByRole("button", { name: /^Yes/ }), card.getByRole("button", { name: /^No/ })];
    await expect(yes).toContainText(side.yes);
    await expect(no).toContainText(side.no);
    for (const words of side.rivals) await expect(page.locator("body")).not.toContainText(words);
    expect(await whole(card), "the decision card shows whole").toBe(true);
    for (const button of [yes, no]) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await shoot(page, testInfo, 1106, `question-${side.side}`);
    await card.getByRole("button", { name: /Test AI Race/ }).click();
    await expect(page.locator("body")).toContainText("LIO: Publish the models? SAE: Copy them?");
    await shoot(page, testInfo, 1106, `card-${side.side}`);
  });
