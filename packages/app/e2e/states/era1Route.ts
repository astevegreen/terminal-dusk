// One seeded game against the Easy AI, played as LIO through Era 1's scoring, stopping at each screen state #785 lists
// for it (not a test file: only *.e2e.ts files are tests). The AI's answers are held back (holdAi.ts) so the screens
// that wait on it can be checked, and the plays are chosen to reach the decisions the list names: a question card's
// event for a yes or no, a rival card for its points for "Event first" or "Points first" and the action, and a card
// that leaves the game for Removed. Escalation closes a region on its own in this seed's game (era1Game.e2e.ts).
import { expect } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import {
  reachable,
  answerOnce,
  closeReveal,
  closeOpeningPanel,
  liftedCard,
  playedCard,
  questionOf,
  stripChips,
  tapAnswer,
} from "../answer.ts";
import { releaseOne } from "./holdAi.ts";
import { lookAround } from "./era1Views.ts";
import { pageDeck } from "./pageDeck.ts";
import type { PageCard } from "./pageDeck.ts";
import { checkState } from "./stateChecks.ts";
import type { StateRun } from "./stateChecks.ts";

const saeEmblem = (page: Page): Locator => page.locator('.game-top .side-emblem[data-side="sae"]');
const banner = (page: Page): Locator => page.getByTestId("prompt");
const openingPanel = (page: Page): Locator => page.getByTestId("opening-panel");
const scoringCard = (page: Page): Locator => page.getByTestId("scoring-card");
const scoringTotal = (page: Page): Locator => page.getByTestId("scoring-total");

type Walk = {
  page: Page;
  testInfo: TestInfo;
  run: StateRun;
  secret: string | null;
  /** The cards of the page's deck, by name. */
  cards: ReadonlyMap<string, PageCard>;
};

const unseen = (walk: Walk, state: string): boolean => !walk.run.seen.includes(state);
const check = (walk: Walk, state: string): Promise<void> => checkState(walk.page, walk.testInfo, walk.run, state);

/** What shows next: a decision for LIO, an answer the AI holds back, an era's scoring walk, or the game's end. */
async function nextUp(page: Page): Promise<"mine" | "held" | "scoring" | "over"> {
  const handle = await page.waitForFunction(
    () => {
      if (document.querySelector('[data-testid="reveal-panel"]')) return "reveal";
      if (document.querySelector('[data-testid="scoring-card"], [data-testid="scoring-total"]')) return "scoring";
      const status = document.querySelector('[data-testid="status-bar"]')?.textContent ?? "";
      if (status.includes("Game over: ")) return "over";
      if (status.includes("Your decision")) return "mine";
      return (window as unknown as { aiHold: { held: () => number } }).aiHold.held() > 0 ? "held" : false;
    },
    undefined,
    { polling: 100 },
  );
  const next = (await handle.jsonValue()) as "reveal" | "mine" | "held" | "scoring" | "over";
  // A hand shown to the player (#886) holds the move until its panel is closed.
  if (next !== "reveal") return next;
  await closeReveal(page);
  return nextUp(page);
}

/** Lifts the card named `name` from the hand strip. */
export async function lift(page: Page, name: string): Promise<Locator> {
  const chip = stripChips(page).filter({ has: page.locator(".strip-chip-name", { hasText: name }) });
  if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
  await expect(liftedCard(page)).toHaveCount(1);
  return liftedCard(page);
}

/** Taps the lifted card's button whose text starts with `start`; true when the answer was taken. */
export async function useLifted(page: Page, start: string): Promise<boolean> {
  const button = liftedCard(page)
    .getByRole("button")
    .filter({ hasText: new RegExp(`^${start}`) });
  if ((await button.count()) === 0) return false;
  return tapAnswer(page, button.first());
}

/** The hand's card names, in the strip's order. */
export const handNames = (page: Page): Promise<string[]> =>
  stripChips(page).locator(".strip-chip-name").allInnerTexts();

/**
 * A lead card. The first time, the AI's pick goes in first: the screen then has SAE's pick and hides it, so the
 * page is kept to check, once both are revealed, that SAE's card was nowhere in it. The second time, LIO picks first
 * and the screen waits for the AI. Either way the lead cards panel shows both, and is closed.
 */
async function openingPick(walk: Walk): Promise<void> {
  const { page } = walk;
  const aiFirst = unseen(walk, "lead card, the AI's pick in and yours open");
  const pickFirst = !aiFirst && unseen(walk, "lead card, yours in and waiting for the AI");
  if (!pickFirst) {
    await releaseOne(page);
    await expect(saeEmblem(page)).toHaveAttribute("data-lit", "false");
  }
  if (aiFirst) {
    await check(walk, "lead card, the AI's pick in and yours open");
    walk.secret = await page.content();
  }
  const [name] = await handNames(page);
  await lift(page, name!);
  if (unseen(walk, "lifted card")) await check(walk, "lifted card");
  expect(await useLifted(page, ""), "the lead card was taken").toBe(true);
  if (pickFirst) {
    await expect(banner(page).getByTestId("waiting")).toBeVisible();
    await check(walk, "lead card, yours in and waiting for the AI");
    await releaseOne(page);
  }
  await expect(openingPanel(page)).toBeVisible();
  if (aiFirst) await expectSecretKept(walk);
  if (unseen(walk, "lead cards panel")) await check(walk, "lead cards panel");
  await closeOpeningPanel(page);
}

/** SAE's lead card, now revealed on the panel, was nowhere on LIO's screen while it was in but hidden. */
async function expectSecretKept(walk: Walk): Promise<void> {
  const picked = openingPanel(walk.page).getByRole("button", { name: /^SAE picked / });
  const name = (await picked.getAttribute("aria-label")) ?? (await picked.innerText());
  const card = name.replace(/^SAE picked /, "").trim();
  const id = walk.cards.get(card)?.id;
  expect(id, `SAE's pick "${card}" is a first-deck card`).toBeDefined();
  expect(walk.secret, "SAE's hidden pick's name on LIO's screen").not.toContain(card);
  expect(walk.secret, "SAE's hidden pick's id on LIO's screen").not.toMatch(new RegExp(String.raw`\b${id!}\b`));
}

/** A card in the hand matching `wanted`, and the button to use it with. */
function choosePlay(walk: Walk, names: string[]): { name: string; use: string } | null {
  const lio = (name: string) => walk.cards.get(name)?.affiliation !== "sae";
  const asks = names.find((n) => lio(n) && walk.cards.get(n)?.asks === true);
  if (unseen(walk, "decision card, yes or no") && asks) return { name: asks, use: "Play the event" };
  const leaves = names.find((n) => lio(n) && walk.cards.get(n)?.leaves === true);
  if (unseen(walk, "card opened from Removed") && leaves) return { name: leaves, use: "Play the event" };
  const rival = names.find((n) => !lio(n));
  if (rival) return { name: rival, use: "Play for" };
  return null;
}

/** LIO's play: "your turn" and the looks around first, then the card the route wants, else any card for its points. */
async function play(walk: Walk): Promise<void> {
  const { page } = walk;
  if (unseen(walk, "your turn")) await check(walk, "your turn");
  await lookAround(page, walk.testInfo, walk.run);
  const names = await handNames(page);
  const wanted = choosePlay(walk, names);
  if (wanted) {
    await lift(page, wanted.name);
    if (await useLifted(page, wanted.use)) return;
  }
  for (const name of names) {
    await lift(page, name);
    if ((await useLifted(page, "Play for")) || (await useLifted(page, "Play the event"))) return;
  }
  throw new Error("no card in the hand could be played");
}

/** The action for a card's points: placing influence. (Escalation closes a region in this seed's game without LIO
 *  intervening, and the closed region is looked for at every step.) */
async function chooseAction(walk: Walk): Promise<void> {
  const { page } = walk;
  if (unseen(walk, "decision card, play-as choice")) await check(walk, "decision card, play-as choice");
  const place = playedCard(page).getByRole("button", { name: "Place influence", exact: true });
  if ((await place.count()) > 0 && (await tapAnswer(page, place))) return;
  await answerOnce(page);
}

/** A big decision card answered Yes or No (a card's question, asked in its own words; its title opens the card). */
async function yesOrNo(page: Page): Promise<boolean> {
  const card = page.locator('.decision-card[data-size="big"]:visible');
  if ((await card.count()) === 0) return false;
  const starts = new Set((await card.getByRole("button").allInnerTexts()).map((text) => text.trim().split(/\s/)[0]));
  return starts.has("Yes") && starts.has("No");
}

/** LIO's decision, by its question. */
async function decide(walk: Walk): Promise<void> {
  const { page } = walk;
  await closeOpeningPanel(page);
  const question = await questionOf(page).innerText();
  if (question.includes("pick a lead card")) return openingPick(walk);
  if (question.includes("play a card for its event or its points")) return play(walk);
  if (question.includes("before or after your points")) {
    if (unseen(walk, "decision card, Event first or Points first"))
      await check(walk, "decision card, Event first or Points first");
    const points = playedCard(page).getByRole("button", { name: "Points first", exact: true });
    if (await tapAnswer(page, points)) return;
  } else if (/spend all \d+ points? on one action/.test(question)) return chooseAction(walk);
  else if (question.includes("place 1 influence") && unseen(walk, "placing influence"))
    await check(walk, "placing influence");
  else if ((await yesOrNo(page)) && unseen(walk, "decision card, yes or no"))
    await check(walk, "decision card, yes or no");
  await answerOnce(page);
}

/** The AI's turn, held: its banner checked once each way, then its answer let through. */
async function aiHeld(walk: Walk): Promise<void> {
  if (!unseen(walk, "opponent's turn") && !unseen(walk, "waiting for the AI to decide")) return releaseOne(walk.page);
  // The waiting line shows once the newest log line has had its 4 seconds in the banner (ticker.e2e.ts).
  const waiting = banner(walk.page).getByTestId("waiting");
  await waiting.waitFor({ timeout: 6_000 }).catch(() => undefined);
  const text = (await waiting.count()) > 0 ? await waiting.innerText() : "";
  if (text.includes("SAE is playing") && unseen(walk, "opponent's turn")) await check(walk, "opponent's turn");
  if (text.includes("Waiting for SAE to decide") && unseen(walk, "waiting for the AI to decide"))
    await check(walk, "waiting for the AI to decide");
  await releaseOne(walk.page);
}

/** A region Escalation has closed, on the whole map where its label says so, the first time one is closed: it opens
 *  again when Escalation falls at the turn's end, so it is looked for at every step. A tall yes/no card beside the
 *  chips' row lies over "Whole map" on a phone (docs/follow-ups.md): then it is looked for at the next step, and a walk
 *  that never checks it still fails (stateChecks.ts `finish`). */
async function closedRegion(walk: Walk): Promise<void> {
  const { page } = walk;
  if (!unseen(walk, "closed region") || (await page.locator(".dm-label-closed").count()) === 0) return;
  const map = page.getByTestId("map-area");
  const whole = map.getByRole("button", { name: "Whole map", exact: true });
  if (page.viewportSize()!.width < 1200 && (await yesOrNo(page)) && !(await reachable(whole))) return;
  await whole.click();
  await expect(map.locator(".dm-label-closed")).toBeVisible();
  await check(walk, "closed region");
}

/** Era 1's scoring walk: its card, then its total. */
async function eraScoring(walk: Walk): Promise<void> {
  await expect(scoringCard(walk.page)).toBeVisible();
  await check(walk, "era scoring");
  await walk.page.keyboard.press("Escape");
  await expect(scoringTotal(walk.page)).toBeVisible();
  await check(walk, "era scoring total");
}

/** Plays the game from its first decision until Era 1's scoring total has been checked. */
export async function walkEra1(page: Page, testInfo: TestInfo, run: StateRun): Promise<void> {
  const cards = new Map((await pageDeck(page)).cards.map((card) => [card.name, card]));
  const walk: Walk = { page, testInfo, run, secret: null, cards };
  for (;;) {
    const next = await nextUp(page);
    if (next === "scoring") return eraScoring(walk);
    await closedRegion(walk); // NOSONAR: await in a loop, one step after another
    if (next === "over") throw new Error("the game ended before Era 1 scored");
    if (next === "mine")
      await decide(walk); // NOSONAR: await in a loop, one step after another
    else await aiHeld(walk); // NOSONAR: await in a loop, one step after another
  }
}
