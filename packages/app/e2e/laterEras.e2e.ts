// The screen states #785 lists for Era 2's and Era 3's themes, checked at both sizes in one seeded game against the AI
// played to its end: no text overflows or is cut, every tap target is at least 44 px (e2e/states/stateChecks.ts), and
// the game over panel shows in the theme of the era the game ends in. The same states are checked in Era 1's theme on
// the way, so changing era is shown to move nothing: each fixed piece (the status strip, the banner, the hand strip,
// the Map tools, the region header, the drawers' frames, the emblems) keeps its box in every theme. And each live era
// change (the eraStarted event) switches the theme without moving a fixed piece or starting an animation. The route
// is in e2e/states/laterEraRoute.ts.
import { expect } from "@playwright/test";
import { test } from "./frozenDeck.ts";
import { questionOf } from "./answer.ts";
import { fixRandom, gentleAi, openOwnerGame } from "./start.ts";
import { movedAcrossThemes } from "./states/compareBoxes.ts";
import { eraSwitches, recordEraSwitches } from "./states/eraSwitch.ts";
import { walkLaterEras } from "./states/laterEraRoute.ts";
import { BASELINE_STATES, ERA_THEMES, LATER_ERA_STATES, LIVE_STATES } from "./states/laterEraStates.ts";
import { finish, newRun } from "./states/stateChecks.ts";

/** The seed whose game lasts all 10 turns and reaches every listed state (fixRandom; seed 6 lasted 10 turns until
 *  Credibility came on, #1071, seed 1 until the opening before turn 1, #1073, and 28 until the gentler Easy played it,
 *  #1090, 13 until the guess of the rival's hand kept to the eras already started, #1162, 7 until the card
 *  overhaul's batch 1, #1106, ended its game before Era 3, and 15 until its batch 2 ended that game on turn 9). */
// Played on the frozen deck (frozenDeck.ts), so a card change does not move the game.
const SEED = 1;

test("each Era 2 and Era 3 game screen keeps its text whole and its tap targets large, and changing era moves nothing", async ({
  page,
}, testInfo) => {
  // A whole game: about 190 of LIO's decisions and a check at each of 32 states, in about a minute on a desktop PC;
  // three times that for a slower CI machine.
  test.setTimeout(240_000);
  await fixRandom(page, SEED);
  await gentleAi(page);
  await recordEraSwitches(page);
  await openOwnerGame(page, "Play against the AI", "Easy");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  // A phone's row of lasting chips (#1038) takes its height from the map while any chip shows, and each era's game has
  // its own chips: this test is of what a change of era moves, so the row is out.
  await page.addStyleTag({ content: ".game > .lasting-dock { display: none !important; }" });
  const run = newRun("later-eras");
  await walkLaterEras(page, testInfo, run);

  // Each live era start switched the theme once, in era order, moving no fixed piece and starting no animation.
  const switches = await eraSwitches(page);
  expect.soft(switches.map((s) => `${s.from} -> ${s.to}`)).toEqual(["terminal -> newsDesk", "newsDesk -> dashboard"]);
  for (const s of switches)
    expect.soft({ started: s.started, moved: s.moved }, `${s.from} -> ${s.to}`).toEqual({ started: [], moved: [] });
  // The same state in each theme: the fixed pieces keep their boxes. In those states the banner holds the same
  // question in every era. During a scoring walk it holds that frame's newest move, or nothing, so it is left out.
  expect.soft(movedAcrossThemes(run, BASELINE_STATES, ERA_THEMES)).toEqual([]);
  const baseline = new Set(BASELINE_STATES);
  const scoring = LATER_ERA_STATES.filter((s) => !baseline.has(s));
  expect.soft(movedAcrossThemes(run, scoring, ERA_THEMES.slice(1), ["banner"])).toEqual([]);
  await finish(testInfo, run, LIVE_STATES);
});
