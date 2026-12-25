// Every Era 1 screen state at the big sizes (#879; docs/design/screen-layout.md, principle 6): the seeded game of
// era1Game.e2e.ts is walked at 1280x800, 1920x1080, 2560x1440 and 3840x2160, each state through the same checks (text
// whole, tap targets at least 44 px, fixed boxes recorded: stateChecks.ts). Then, state by state, each piece is its
// 1280x800 size times the screen's scale (uiScale, sizes.ts), and each card or panel that opens over the map is whole
// on the screen and clear of the status strip and the hand strip. The pieces: the status strip, thin banner, hand
// strip, map tools, region header, drawers, the lifted card, a decision card, the scoring card and total, a panel, the
// country details box and a plaque. Screenshots: stateChecks.ts (SHOTS_DIR keeps a copy).
// The sizes are split over two test files (BIG_SIZE_GROUPS), each walking its own 1280x800 baseline first, so CI can
// run them side by side: walked in one file, the four sizes took over 5 minutes on one worker.
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { questionOf } from "./answer.ts";
import { playFrozenDeck } from "./frozenDeck.ts";
import { BIG_SIZES, uiScale } from "./sizes.ts";
import { fixRandom, openOwnerGame } from "./start.ts";
import { ERA1_GAME_STATES, statesAt } from "./states/era1States.ts";
import { walkEra1 } from "./states/era1Route.ts";
import { holdAiAnswers } from "./states/holdAi.ts";
import { finish, newRun } from "./states/stateChecks.ts";
import type { StateRun } from "./states/stateChecks.ts";
import type { SizedBox } from "./states/sizedPieces.ts";

/** The seed whose game reaches every listed state (era1Game.e2e.ts). */
// Played on the frozen deck (frozenDeck.ts), so a card change does not move the game.
const SEED = 6;
/**
 * How each size of a piece is checked against its 1280x800 size: "scale" is that size times the screen's scale;
 * "share" is the same share of the screen's width (a drawer is half the screen by design, the pinned log a quarter);
 * "grows" is between half the scale's growth and all of it (the lifted card and the era total are as wide as the screen allows, so their words
 * wrap in less lines than at 1280x800). The drawn plaque and badge follow the scale; a state compares whichever form
 * the fit rule shows in both runs. A piece that spans the screen follows the scale in height only.
 * The lifted card, scoring card and era total have widths in px of the scale, so their width follows it exactly: an
 * unscaled width wraps the text taller and could still pass the height range. The decision card's width is its
 * text's, up to 18em, so it only has to grow.
 */
type Rule = "scale" | "share" | "grows";
const COMPARED: Record<string, Partial<Record<"width" | "height", Rule>>> = {
  statusStrip: { height: "scale" },
  banner: { height: "scale" },
  handStrip: { height: "scale" },
  mapTools: { height: "scale" },
  regionHeader: { height: "scale" },
  logDrawer: { width: "share" },
  detailsDrawer: { width: "share" },
  lioEmblem: { width: "scale", height: "scale" },
  saeEmblem: { width: "scale", height: "scale" },
  liftedCard: { width: "scale", height: "grows" },
  decisionCard: { width: "grows", height: "scale" },
  scoringCard: { width: "scale", height: "scale" },
  scoringTotal: { width: "scale", height: "grows" },
  panel: { width: "scale" },
  detailsBox: { width: "scale" },
  plaque: { width: "scale", height: "scale" },
  badge: { width: "scale", height: "scale" },
};
/** Pieces that open over the map: whole on the screen, and not over the status strip or the hand strip. */
const OVERLAYS = ["liftedCard", "decisionCard", "scoringCard", "scoringTotal", "panel", "detailsBox"];

type Boxes = Record<string, SizedBox>;
/** A state's boxes: the fixed pieces' and the sized pieces'. */
const boxesIn = (run: StateRun, state: string): Boxes => ({ ...run.boxes[state], ...run.sized[state] });

type Size = { width: number; height: number };

const near = (value: number, wanted: number): boolean => Math.abs(value - wanted) <= Math.max(2, wanted * 0.03);

/** Whether `now` (a size of a piece) is right for `rule`, given its 1280x800 size `was`; a sentence when it is not. */
function wrong(rule: Rule, now: number, was: number, scale: number, size: Size): string | null {
  switch (rule) {
    case "scale":
      return near(now, was * scale) ? null : `${now}, wanted ${(was * scale).toFixed(1)} (${was} x ${scale})`;
    case "share": {
      const wanted = (was / 1280) * size.width;
      return near(now, wanted) ? null : `${now}, wanted ${wanted.toFixed(1)} (${was} of 1280 wide)`;
    }
    case "grows": {
      const low = was * (1 + (scale - 1) / 2);
      return now >= low - 2 && now <= was * scale + 2
        ? null
        : `${now}, wanted ${low.toFixed(1)} to ${(was * scale).toFixed(1)}`;
    }
  }
}

/** The pieces of one state whose size is out of proportion with their 1280x800 size. */
function outOfProportion(state: string, now: Boxes, was: Boxes, size: Size): string[] {
  const scale = uiScale(size);
  const problems: string[] = [];
  for (const [name, dims] of Object.entries(COMPARED)) {
    const a = now[name];
    const b = was[name];
    if (!a || !b || (state === "the log pinned" && name === "logDrawer")) continue;
    for (const [dim, rule] of Object.entries(dims) as ["width" | "height", Rule][]) {
      const bad = wrong(rule, a[dim], b[dim], scale, size);
      if (bad) problems.push(`${state}: ${name} ${dim} ${bad}`);
    }
  }
  return problems;
}

const overlap = (a: SizedBox, f: SizedBox): boolean =>
  a.x < f.x + f.width && a.x + a.width > f.x && a.y < f.y + f.height && a.y + a.height > f.y;

/** The cards and panels of one state that are off the screen or over the status strip or the hand strip. */
function misplaced(state: string, now: Boxes, size: Size): string[] {
  const problems: string[] = [];
  for (const name of OVERLAYS) {
    const a = now[name];
    if (!a) continue;
    if (a.x < -0.5 || a.y < -0.5 || a.x + a.width > size.width + 0.5 || a.y + a.height > size.height + 0.5)
      problems.push(`${state}: ${name} is off the screen`);
    for (const furniture of ["statusStrip", "handStrip"]) {
      const f = now[furniture];
      if (f && overlap(a, f)) problems.push(`${state}: ${name} overlaps the ${furniture}`);
    }
  }
  return problems;
}

/** What is wrong with `run` (at `size`) against the 1280x800 run: sizes out of proportion, pieces off screen or overlapping. */
const problemsOf = (run: StateRun, base: StateRun, size: Size): string[] =>
  run.seen.flatMap((state) => [
    ...outOfProportion(state, boxesIn(run, state), boxesIn(base, state), size),
    ...misplaced(state, boxesIn(run, state), size),
  ]);

/** Walks the seeded game at `size`, through every state's checks (stateChecks.ts); returns the run. */
async function walkAt(page: Page, testInfo: TestInfo, size: Size): Promise<StateRun> {
  await page.setViewportSize(size);
  const wasServed = await playFrozenDeck(page);
  await fixRandom(page, SEED);
  await holdAiAnswers(page);
  await openOwnerGame(page, "Play against the AI", "Easy");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  const run = newRun(`big-${size.width}`);
  await walkEra1(page, testInfo, run);
  wasServed();
  await finish(testInfo, run, statesAt(ERA1_GAME_STATES, size.width));
  return run;
}

/**
 * The sizes each test file walks in turn, in two groups (bigScreenStates.e2e.ts, bigScreenStates4k.e2e.ts): 1280x800
 * first, then the group's bigger sizes, each compared with that file's 1280x800 run.
 */
export const BIG_SIZE_GROUPS: Size[][] = [BIG_SIZES.slice(0, 3), [BIG_SIZES[0]!, ...BIG_SIZES.slice(3)]];

export type BigRuns = Map<number, StateRun>;

export const bigScreenTitle = (size: Size): string =>
  `every Era 1 screen state at ${size.width}x${size.height} keeps its pieces in proportion, whole and clear`;

/**
 * Walks the game at `size` and compares it with the 1280x800 run in `runs` (walked first, in the same file). The sizes
 * are set here, so either project could run them; the phone project's copy would only repeat the desktop's work.
 */
export async function checkBigScreen(page: Page, testInfo: TestInfo, size: Size, runs: BigRuns): Promise<void> {
  test.setTimeout(420_000);
  if (testInfo.project.name.startsWith("phone")) return;
  const run = await walkAt(page, testInfo, size);
  runs.set(size.width, run);
  const base = runs.get(BIG_SIZES[0]!.width)!;
  expect(problemsOf(run, base, size), `${size.width}x${size.height} against 1280x800`).toEqual([]);
}
