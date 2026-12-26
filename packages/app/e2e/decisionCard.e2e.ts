// The decision card (#776), at 844x390 and 1280x800 on the card test page (cards/cards.tsx): every yes/no card of the
// first deck opens its card wholly between the status strip and the hand strip with no scrolling, both answers at least
// 44 px and each name including its line; a card that asks both sides shows its own labels (#821), not a bare Yes and No; the card that asks
// opens whole when tapped; Pass, Stop realigning and a discard of two from the rival's hand answer from the card.
import { firstDeckCardQuestion, firstDeckCardRules, firstDeckQuestionCards } from "@terminal-dusk/host/first-deck";
import { expect, test } from "@playwright/test";
import type { ActiveModifier } from "@terminal-dusk/engine";
import type { Page, TestInfo } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { answerLines } from "../src/answerLines.ts";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);
const answers = (page: Page): Promise<unknown[]> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.answers.slice());
const decision = (page: Page) => page.getByTestId("decision");

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`776-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

type Measured = {
  id: string;
  split: boolean;
  found: boolean;
  box: { top: number; bottom: number; left: number; right: number };
  room: { top: number; bottom: number; width: number };
  scrolls: boolean;
  halves: { text: string; width: number; height: number; cut: boolean; hasLine: boolean }[];
};

/** What is wrong with one measured decision card, if anything. */
function problemsOf({ id, split, found, box, room, scrolls, halves }: Measured): string[] {
  if (!found) return [`${id}: no decision card`];
  const off =
    box.top < room.top - 0.5 || box.bottom > room.bottom + 0.5 || box.left < -0.5 || box.right > room.width + 0.5;
  const small = halves.filter((h) => h.height < 44 || h.width < 44 || h.cut || h.hasLine !== split);
  return [
    ...(off ? [`${id}: off the room ${JSON.stringify({ box, room })}`] : []),
    ...(scrolls ? [`${id}: scrolls`] : []),
    ...(halves.length === 2 ? [] : [`${id}: ${halves.length} answers`]),
    ...small.map((h) => `${id}: "${h.text.slice(0, 20)}" is ${h.width}x${h.height}, cut ${h.cut}, line ${h.hasLine}`),
  ];
}

const MODIFIED: { name: string; modifiers: ActiveModifier[] }[] = [
  { name: "", modifiers: [] },
  // Playtest round 4: each spend then also says what it is worth now, so the lines are at their longest.
  {
    name: ", its spends worth more now",
    modifiers: [
      {
        mod: { hook: "opsValue", side: "both", add: 1 },
        source: "e1-neu-007",
        expires: { kind: "turnEnd", turn: 1 },
      },
    ],
  },
];
for (const { name, modifiers } of MODIFIED)
  test(`every yes/no card's decision card lies wholly between the strips, with no scroll and answers of 44 px${name}`, async ({
    page,
  }) => {
    await openCardsPage(page);
    await show(page, { modifiers });
    // A card that asks each side its own question (#1106) is measured for SAE too: other words, other lines.
    const cards = firstDeckQuestionCards.flatMap((id) => {
      const same = firstDeckCardQuestion(id, "lio") === firstDeckCardQuestion(id, "sae");
      return (same ? (["lio"] as const) : (["lio", "sae"] as const)).map((side) => ({
        id,
        side,
        split: answerLines(id, side, firstDeckCardRules(id)) !== undefined,
      }));
    });
    const measured: Measured[] = await page.evaluate((list) => {
      const cardsPage = (window as unknown as { cardsPage: CardsPage }).cardsPage;
      return list.map(({ id, side, split }) => {
        cardsPage.show({ ask: side === "lio" ? "yesNo" : "bothSae", human: side, asking: id, hand: [] });
        const card = document.querySelector<HTMLElement>('[data-testid="decision"] .decision-card[data-size="big"]');
        const r = card?.getBoundingClientRect() ?? new DOMRect();
        const prompt = document.querySelector('[data-testid="prompt"]')?.getBoundingClientRect().bottom ?? 0;
        const top = Math.max(document.querySelector(".game-top")!.getBoundingClientRect().bottom, prompt);
        const buttons = [...(card?.querySelectorAll<HTMLElement>(".decision-halves > button") ?? [])];
        return {
          id,
          split,
          found: card !== null,
          box: { top: r.top, bottom: r.bottom, left: r.left, right: r.right },
          room: {
            top,
            bottom: document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top,
            width: window.innerWidth,
          },
          scrolls: card !== null && card.scrollHeight > card.clientHeight + 1,
          halves: buttons.map((button) => ({
            text: button.textContent ?? "",
            width: button.getBoundingClientRect().width,
            height: button.getBoundingClientRect().height,
            cut: button.scrollHeight > button.clientHeight + 1,
            hasLine: button.querySelector(".answer-line") !== null,
          })),
        };
      });
    }, cards);
    expect(measured.length).toBeGreaterThan(30);
    expect(measured.some((m) => m.halves.some((h) => h.text.includes("now)")))).toBe(modifiers.length > 0);
    expect(measured.flatMap(problemsOf)).toEqual([]);
  });

test("Chip Chokepoint shows Yes filled and No outlined, with its own line under each and a break between", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  await show(page, { ask: "yesNo", asking: "e3-lio-006", hand: [], era: "era-3" });
  const [yes, no] = [
    decision(page).getByRole("button", { name: /^Yes/ }),
    decision(page).getByRole("button", { name: /^No/ }),
  ];
  await expect(yes).toContainText("LIO (you) spends 2 points placing influence");
  await expect(no).toContainText("LIO (you) spends 3 points on one action.");
  // Each name includes its line, so a screen reader tells the two answers apart.
  await expect(
    decision(page).getByRole("button", { name: /^Yes.*the score moves 1 towards LIO \(you\)/ }),
  ).toBeVisible();
  const [a, b] = [await yes.boundingBox(), await no.boundingBox()];
  expect(b!.x - (a!.x + a!.width), "a visible break").toBeGreaterThanOrEqual(8);
  const fill = (button: typeof yes) => button.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill(yes)).not.toBe(await fill(no));
  await shoot(page, testInfo, "yes-no");
  await no.click();
  expect(await answers(page)).toEqual([{ kind: "yesNo", yes: false }]);
});

test("a card that asks both sides shows its own label under Yes and No, not a bare Yes and No (#821)", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  await show(page, { ask: "yesNo", asking: "e3-neu-001", hand: [] });
  await expect(decision(page).locator(".answer-line")).toHaveCount(2);
  await expect(decision(page).getByRole("button", { name: /^Yes.*backs the protesters/ })).toBeVisible();
  await expect(decision(page).getByRole("button", { name: /^No.*backs the old order/ })).toBeVisible();
  await shoot(page, testInfo, "labelled");
});

test("the card that asks opens whole when tapped and closes again", async ({ page }, testInfo) => {
  await openCardsPage(page);
  await show(page, { ask: "yesNo", asking: "e3-lio-006", hand: [] });
  await decision(page)
    .getByRole("button", { name: /the card that asks/ })
    .click();
  const open = page.getByTestId("asking-card");
  await expect(open).toBeVisible();
  await expect(open).toContainText("LIO chooses: Bring the allies in?");
  await shoot(page, testInfo, "asking-open");
  await open.getByRole("button", { name: "Close" }).click();
  await expect(open).toHaveCount(0);
});

test("the question still reads in the thin banner", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { ask: "yesNo", asking: "e3-lio-006", hand: [] });
  await expect(page.getByTestId("prompt").locator(".decision-question")).toContainText("Bring the allies in?");
});

test("Pass and Stop realigning answer from the decision card", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { ask: "extraPlay", asking: null });
  await decision(page).getByRole("button", { name: "Pass" }).click();
  await show(page, { ask: "realign", asking: null });
  await decision(page).getByRole("button", { name: "Stop realigning" }).click();
  expect(await answers(page)).toEqual([{ kind: "pass" }, { kind: "realign", country: null }]);
});

test("a discard of two from the rival's hand: mark, unmark and Discard send one answer with both cards", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  await show(page, { ask: "rivalDiscard", asking: null, shown: ["e1-lio-001", "e1-sae-001", "e1-neu-001"], hand: [] });
  const card = decision(page);
  const send = card.getByRole("button", { name: "Discard", exact: true });
  const chips = card.locator(".decision-chip");
  await expect(chips).toHaveCount(3);
  await expect(send).toBeDisabled();
  await chips.nth(0).click();
  await chips.nth(2).click();
  await chips.nth(2).click();
  await expect(send).toBeDisabled();
  await chips.nth(1).click();
  await expect(send).toBeEnabled();
  await shoot(page, testInfo, "rival-discard");
  await send.click();
  expect(await answers(page)).toEqual([{ kind: "discardCards", cards: ["e1-lio-001", "e1-sae-001"] }]);
});
