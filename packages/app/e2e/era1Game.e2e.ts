// Every screen state of a game against the AI that #785 lists for Era 1's theme, checked at both sizes: no text
// overflows or is cut, every tap target is at least 44 px, and the fixed pieces' boxes are recorded for the later eras'
// run to compare with. Also the opening pick keeps SAE's card secret: while its pick is in and LIO's is open, its card
// is nowhere on LIO's screen. The route and the checks are in e2e/states/.
import { expect, test } from "@playwright/test";
import { questionOf } from "./answer.ts";
import { fixRandom, openOwnerGame } from "./start.ts";
import { ERA1_GAME_STATES, statesAt } from "./states/era1States.ts";
import { walkEra1 } from "./states/era1Route.ts";
import { holdAiAnswers } from "./states/holdAi.ts";
import { finish, newRun } from "./states/stateChecks.ts";

/** The seed whose game reaches every listed state (fixRandom). */
const SEED = 6;

test("each Era 1 game screen keeps its text whole and its tap targets large, and the opening pick stays secret", async ({
  page,
}, testInfo) => {
  // Three turns of a game: about 40 of LIO's decisions, 30 of the AI's and a check at each of 23 states, in about a
  // minute on a desktop PC; three times that for a slower CI machine.
  test.setTimeout(180_000);
  await fixRandom(page, SEED);
  await holdAiAnswers(page);
  await openOwnerGame(page, "Play against the AI", "Easy");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  const run = newRun("era1");
  await walkEra1(page, testInfo, run);
  await finish(testInfo, run, statesAt(ERA1_GAME_STATES, page.viewportSize()!.width));
});
