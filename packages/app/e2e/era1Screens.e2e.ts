// The screen states #785 lists for Era 1's theme that a game against the AI does not reach, checked at both sizes as
// era1Game.e2e.ts checks its own (e2e/states/stateChecks.ts): the home menu, the tutorial, a refused action in Test
// mode, and the hand strip with an empty hand and an empty deck, which no Era 1 game reaches (hands refill each turn
// and Era 1's deck lasts into Era 2), drawn on the strip test page from a real frame.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerOnce, liftedCard, playedCard, questionOf, stripChips, yourDecision } from "./answer.ts";
import { tapMiddle } from "./mapTaps.ts";
import { viewAs } from "./menu.ts";
import { change, openStripPage } from "./stripPage.ts";
import { ERA1_SCREEN_STATES } from "./states/era1States.ts";
import { checkState, finish, newRun } from "./states/stateChecks.ts";
import type { StateRun } from "./states/stateChecks.ts";

/** A country LIO may place in on Test mode's map that SAE controls with one more influence (test-map.json: SAE 1,
 *  stability 2). */
const CONTESTED = "test-f1";

const refusal = (page: Page) => page.getByTestId("refusal");
const contested = (page: Page) => page.getByTestId("map-area").locator(`.dm-marker[data-country="${CONTESTED}"]`);

/** Taps the first button whose text starts with `start` on any card in the hand; true when one was there. */
async function spendFromHand(page: Page, start: RegExp): Promise<boolean> {
  for (let i = 0; i < (await stripChips(page).count()); i++) {
    await stripChips(page).nth(i).click();
    const spend = liftedCard(page).getByRole("button", { name: start });
    if ((await spend.count()) > 0) {
      await spend.first().click();
      return true;
    }
  }
  return false;
}

/** SAE's answer: every card for its points, every action a placing, every placing in the contested country while it
 *  is open to them; anything else as it comes. */
async function answerAsSae(page: Page): Promise<void> {
  const question = await questionOf(page).innerText();
  const pick = contested(page).locator(".dm-pick");
  if (question.includes("play a card for its event or its points") && (await spendFromHand(page, /^Play for/))) return;
  if (question.includes("before or after your points")) {
    return playedCard(page).getByRole("button", { name: "Points first", exact: true }).click();
  }
  const place = playedCard(page).getByRole("button", { name: "Place influence", exact: true });
  if (/spend all \d+ points? on one action/.test(question) && (await place.count()) > 0) return place.click();
  if (question.includes("place 1 influence") && (await pick.count()) > 0) return tapMiddle(page, pick);
  await answerOnce(page);
}

/** Plays Test mode as both sides until LIO is asked to play a card with SAE in control of the contested country. */
async function untilLioPlaysAgainstControl(page: Page): Promise<void> {
  for (let step = 0; step < 40; step++) {
    await viewAs(page, "LIO");
    if (await yourDecision(page).isVisible()) {
      const plays = (await questionOf(page).innerText()).includes("play a card for its event or its points");
      if (plays && (await contested(page).getAttribute("data-control")) === "sae") return;
      await answerOnce(page);
      continue;
    }
    await viewAs(page, "SAE");
    await expect(yourDecision(page)).toBeVisible();
    await answerAsSae(page);
  }
  throw new Error("SAE never took the contested country before a play of LIO's");
}

/** Plays a card from LIO's hand for exactly 1 point, its own or a neutral one (no rival event to order). */
async function spendOnePoint(page: Page): Promise<void> {
  for (let i = 0; i < (await stripChips(page).count()); i++) {
    await stripChips(page).nth(i).click();
    const spend = liftedCard(page).getByRole("button", { name: "Play for 1 point", exact: true });
    if ((await spend.count()) > 0) return spend.click();
  }
  throw new Error("no card in LIO's hand is worth 1 point");
}

/**
 * A refused action: LIO spends 1 point on placing, and taps the country SAE controls, which would cost 2. The screen
 * offers every country the placing lists (countryChoices.ts); the rules take only what the points can pay for (engine
 * placing.ts), so the answer is refused and the screen says so.
 */
async function refusedAction(page: Page, testInfo: Parameters<typeof checkState>[1], run: StateRun): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Test mode" }).click();
  await expect(page.getByRole("heading", { name: "Test mode" })).toBeVisible();
  await untilLioPlaysAgainstControl(page);
  await spendOnePoint(page);
  await playedCard(page).getByRole("button", { name: "Place influence", exact: true }).click();
  await expect(questionOf(page)).toContainText("place 1 influence (1 point left)");
  await tapMiddle(page, contested(page).locator(".dm-pick"));
  await expect(refusal(page)).toHaveText(/^Refused: /);
  // The banner says it too, where the player looks.
  await expect(page.getByTestId("prompt").getByRole("alert")).toHaveText(/^Refused: /);
  await checkState(page, testInfo, run, "refused action in Test mode");
}

/** The longest kind of log line the game writes (eventPresentation.ts, `intervened` with tech), for the banner. */
const LONG_LINE =
  "LIO intervened in Saudi Arabia: draw 4 + 3 points - 2 x stability 2 + 1 tech = 3; removed 2 rival influence, added 1 own.";

test("Era 1's other screens keep their text whole and their tap targets large: home, tutorial, a refusal, an empty hand and deck", async ({
  page,
}, testInfo) => {
  // The Test-mode game takes about 10 answers (SAE takes the contested country on its first play): about 5 s on a
  // desktop PC, with the tutorial and the strip page; six times that for a slower CI machine.
  test.setTimeout(60_000);
  const run = newRun("era1-screens");

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play against the AI" })).toBeVisible();
  await checkState(page, testInfo, run, "home menu");

  await page.getByRole("button", { name: "Tutorial" }).click();
  await expect(page.locator(".tutorial-coach")).toBeVisible();
  await checkState(page, testInfo, run, "tutorial");

  await refusedAction(page, testInfo, run);

  await openStripPage(page);
  await change(page, { ask: null, emptyHand: true });
  await expect(stripChips(page)).toHaveCount(0);
  await checkState(page, testInfo, run, "empty hand");
  await change(page, { ask: null, deck: 0 });
  await expect(page.getByTestId("strip-counts")).toContainText("Deck 0");
  await checkState(page, testInfo, run, "empty deck");
  // Not one of the issue's states, but the banner's newest log line has to stay whole too: the game's longest kind.
  await change(page, { ask: null, log: [LONG_LINE] });
  await expect(page.getByTestId("ticker")).toContainText(LONG_LINE);
  await checkState(page, testInfo, run, "a long log line in the banner");

  await finish(testInfo, run, ERA1_SCREEN_STATES);
});
