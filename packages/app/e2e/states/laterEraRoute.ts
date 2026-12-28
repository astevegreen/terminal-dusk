// One seeded game against the Easy AI, played as LIO to its end, stopping at each screen state #785 lists for Era 2's
// and Era 3's themes, and at the same states in Era 1's theme for the boxes to be compared with (not a test file: only
// *.e2e.ts files are tests). Each state is named by the theme the game's root wears when it is checked
// (laterEraStates.ts), so the run proves which theme it saw. A theme whose states are all checked is played through
// quickly. The AI answers at once: no screen here waits on it.
import { expect } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import {
  answerOnce,
  closeReveal,
  closeOpeningPanel,
  endScoringWalk,
  playedCard,
  questionOf,
  tapAnswer,
} from "../answer.ts";
import { handNames, lift, useLifted } from "./era1Route.ts";
import { lookAround } from "./era1Views.ts";
import { themeNow } from "./eraSwitch.ts";
import { BASELINE_STATES, GAME_OVER, inTheme, LATER_ERA_STATES } from "./laterEraStates.ts";
import { checkState } from "./stateChecks.ts";
import type { StateRun } from "./stateChecks.ts";

const scoringCard = (page: Page): Locator => page.getByTestId("scoring-card");
const scoringTotal = (page: Page): Locator => page.getByTestId("scoring-total");

type Live = { page: Page; testInfo: TestInfo; run: StateRun; theme: string };

/** The states the run takes in `theme`. */
const statesOf = (theme: string): readonly string[] => (theme === "terminal" ? BASELINE_STATES : LATER_ERA_STATES);
const BASELINE = new Set(BASELINE_STATES);
const LATER = new Set<string>(LATER_ERA_STATES);

const wants = (live: Live, state: string): boolean =>
  (live.theme === "terminal" ? BASELINE : LATER).has(state) && !live.run.seen.includes(inTheme(live.theme, state));

const check = (live: Live, state: string): Promise<void> =>
  checkState(live.page, live.testInfo, live.run, inTheme(live.theme, state));

/** Whether every state of the theme showing now is checked. */
const done = (live: Live): boolean => statesOf(live.theme).every((s) => live.run.seen.includes(inTheme(live.theme, s)));

/** What shows next: a decision for LIO, an era's scoring walk, or the game's end. */
async function nextUp(page: Page): Promise<"mine" | "scoring" | "over"> {
  const handle = await page.waitForFunction(
    () => {
      if (document.querySelector('[data-testid="reveal-panel"]')) return "reveal";
      if (document.querySelector('[data-testid="scoring-card"], [data-testid="scoring-total"]')) return "scoring";
      if (document.querySelector('[data-testid="era-event"]')) return "event";
      const status = document.querySelector('[data-testid="status-bar"]')?.textContent ?? "";
      if (status.includes("Game over: ")) return "over";
      return status.includes("Your decision") ? "mine" : false;
    },
    undefined,
    { polling: 100 },
  );
  const next = (await handle.jsonValue()) as "reveal" | "event" | "mine" | "scoring" | "over";
  // A hand shown to the player (#886) and an era's event (#1106) each hold the move until their panel is closed.
  if (next === "reveal") await closeReveal(page);
  else if (next === "event") await page.getByTestId("era-event").getByRole("button", { name: "Continue" }).click();
  else return next;
  return nextUp(page);
}

/** An era's scoring walk: its card, then its total, the first time the theme shows one; else skipped. */
async function scoring(live: Live): Promise<void> {
  const { page } = live;
  if (!wants(live, "era scoring")) return endScoringWalk(page);
  await expect(scoringCard(page)).toBeVisible();
  await check(live, "era scoring");
  await page.keyboard.press("Escape");
  await expect(scoringTotal(page)).toBeVisible();
  await check(live, "era scoring total");
  await page.keyboard.press("Escape");
  await expect(scoringTotal(page)).toBeHidden();
}

/** Back to the whole map, before a state that is compared across themes and does not zoom by itself. A phone's map
 *  stays on whatever region the last tap zoomed it into, with the region header over it, and that differs between one
 *  era's turn and another's: the header would show in one theme's state and not in another's. The header's own box is
 *  compared in the states that zoom on purpose (era1Views.ts). */
async function wholeMap(page: Page): Promise<void> {
  const region = page.getByRole("navigation", { name: "Region shown" });
  if (!(await region.isVisible())) return;
  await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
  await expect(region).toBeHidden();
}

/** LIO's play: "your turn" and the looks around first, then a card lifted and spent for its points, so the action
 *  choice and the placing follow; any card's event when none can be spent. */
async function play(live: Live): Promise<void> {
  const { page } = live;
  await wholeMap(page);
  if (wants(live, "your turn")) await check(live, "your turn");
  await lookAround(page, live.testInfo, live.run, {
    only: statesOf(live.theme),
    name: (state) => inTheme(live.theme, state),
  });
  const names = await handNames(page);
  for (const name of names) {
    await lift(page, name);
    if (wants(live, "lifted card")) await check(live, "lifted card");
    if (await useLifted(page, "Play for")) return;
  }
  for (const name of names) {
    await lift(page, name);
    if (await useLifted(page, "Play the event")) return;
  }
  throw new Error("no card in the hand could be played");
}

/** LIO's decision, by its question; quickly answered once the theme's states are all checked. */
async function decide(live: Live): Promise<void> {
  const { page } = live;
  await closeOpeningPanel(page);
  if (done(live)) return answerOnce(page);
  const question = await questionOf(page).innerText();
  if (question.includes("play a card for its event or its points")) return play(live);
  if (/spend all \d+ points? on one action/.test(question)) {
    if (wants(live, "decision card, play-as choice")) {
      await wholeMap(page);
      await check(live, "decision card, play-as choice");
    }
    const place = playedCard(page).getByRole("button", { name: "Place influence", exact: true });
    if ((await place.count()) > 0 && (await tapAnswer(page, place))) return;
  } else if (question.includes("place 1 influence") && wants(live, "placing influence")) {
    await wholeMap(page);
    await check(live, "placing influence");
  }
  await answerOnce(page);
}

/** The game over panel, in the theme of the era the game ended in. */
async function gameOver(live: Live): Promise<void> {
  await expect(live.page.getByTestId("game-over-panel")).toBeVisible();
  await check(live, GAME_OVER);
}

/** Plays the game from its first decision to its end, checking each state in the theme it shows in. */
export async function walkLaterEras(page: Page, testInfo: TestInfo, run: StateRun): Promise<void> {
  for (;;) {
    const next = await nextUp(page);
    const live: Live = { page, testInfo, run, theme: await themeNow(page) };
    if (next === "over") return gameOver(live);
    if (next === "scoring")
      await scoring(live); // NOSONAR: await in a loop, one step after another
    else await decide(live); // NOSONAR: await in a loop, one step after another
  }
}
