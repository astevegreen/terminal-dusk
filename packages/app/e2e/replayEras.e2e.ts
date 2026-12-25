// A replay in each era's theme (#785), at both sizes, from one seeded game against the AI played to its end. Stepping
// across an era's start, either way, switches the theme without moving a fixed piece or starting an animation;
// jumping to the last move or back to the first (opening the replay mid-era, in effect) starts none either; with
// reduced motion nothing runs at all. In each era a frame of the replay, and the era's card with the longest rules
// text opened whole, keep their text whole and their tap targets large; the same country's details keep their box in
// every theme, and the same card opened keeps its edges (its height is as its lettering needs). Moving about the
// replay is in e2e/states/replaySteps.ts. The game is the frozen deck's (e2e/frozenDeck.ts); cardFace.e2e.ts opens
// the shipped deck's longest cards the same way.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { test } from "./frozenDeck.ts";
import { playToGameOver } from "./finishGame.ts";
import { menuClick } from "./menu.ts";
import { fixRandom, gentleAi } from "./start.ts";
import { movedAcrossThemes, movedBetween } from "./states/compareBoxes.ts";
import { closeLifted } from "./states/era1Views.ts";
import { recordEraSwitches, themeNow } from "./states/eraSwitch.ts";
import type { EraSwitch } from "./states/eraSwitch.ts";
import { ERA_THEMES, inTheme, REPLAY_STATES } from "./states/laterEraStates.ts";
import { countryDetailsBox, liftedBox, movesInAll, openCardNamed, stepOnce, stepTo } from "./states/replaySteps.ts";
import { pageDeck } from "./states/pageDeck.ts";
import type { Box } from "./states/stateChecks.ts";
import { checkState, finish, newRun } from "./states/stateChecks.ts";

/** A seed whose game, on the frozen deck, reaches Era 3 and shows each era's longest card in a hand, Discard or Removed by that era's end
 *  (of seeds 1 to 9, only 4 and 5 did until the opening before turn 1, #1073; 8 until the gentler Easy played it,
 *  #1090; 14 until the bid's winner chose its order, #1097; 2 until the guess of the rival's hand kept to the eras
 *  already started, #1162; 16 until the card overhaul's batch 2, #1106). */
const SEED = 19;
const ERAS = ["era-1", "era-2", "era-3"] as const;

/** A theme change that started nothing and moved nothing. */
const quiet = (from: string, to: string): Partial<EraSwitch> => ({ from, to, started: [], moved: [] });
const changeOf = (s: EraSwitch | null): Partial<EraSwitch> | null =>
  s && { from: s.from, to: s.to, started: s.started, moved: s.moved };

/** Each era's first move in the replay, in era order; the replay is left at the last era's first move. */
async function eraStarts(page: Page): Promise<number[]> {
  const starts = [1];
  for (const theme of ERA_THEMES.slice(1)) starts.push(await stepTo(page, { theme }));
  expect(starts, "every era starts in the replay").not.toContain(-1);
  return starts;
}

/** Steps once each way across each era's start, with real clicks, and returns what each step changed. */
async function acrossEachStart(page: Page, starts: readonly number[]): Promise<Record<string, EraSwitch | null>> {
  const seen: Record<string, EraSwitch | null> = {};
  for (let era = 1; era < starts.length; era++) {
    await stepTo(page, { move: starts[era]! - 1 });
    seen[`Forward into ${ERA_THEMES[era]}`] = await stepOnce(page, "Forward");
    seen[`Back out of ${ERA_THEMES[era]}`] = await stepOnce(page, "Back");
  }
  return seen;
}

test("a replay wears each era's theme, keeps each era's screens whole, and changing era moves and starts nothing", async ({
  page,
}, testInfo) => {
  // A whole game against the AI (about 45 s on a desktop PC), then about 600 replay steps taken inside the page and
  // some 30 checks; three times that for a slower CI machine.
  test.setTimeout(300_000);
  await fixRandom(page, SEED);
  await gentleAi(page);
  await recordEraSwitches(page);
  await playToGameOver(page);
  await menuClick(page, "Watch replay");
  await expect(page.locator(".replay-move")).toHaveText(/^Move 1 of \d+$/);
  expect(await themeNow(page)).toBe("terminal");
  // A phone's row of lasting chips (#1038) takes its height from the map while any chip shows, so the map moves where a
  // step brings or ends a chip, whatever the era: this test is of what a change of era moves, so the row is out.
  await page.addStyleTag({ content: ".game > .lasting-dock { display: none !important; }" });
  const starts = await eraStarts(page);
  const last = await movesInAll(page);

  // Single steps across each era's start, then the jumps to the last move and back to the first.
  const steps = await acrossEachStart(page, starts);
  await stepTo(page, { move: 1 });
  steps["Last, from the first move"] = await stepOnce(page, "Last");
  steps["First, from the last move"] = await stepOnce(page, "First");
  expect.soft(Object.fromEntries(Object.entries(steps).map(([k, s]) => [k, changeOf(s)]))).toEqual({
    "Forward into newsDesk": quiet("terminal", "newsDesk"),
    "Back out of newsDesk": quiet("newsDesk", "terminal"),
    "Forward into dashboard": quiet("newsDesk", "dashboard"),
    "Back out of dashboard": quiet("dashboard", "newsDesk"),
    "Last, from the first move": quiet("terminal", "dashboard"),
    "First, from the last move": quiet("dashboard", "terminal"),
  });

  // With reduced motion, nothing runs just after a change of era: not even the excused cursor blink or pulses.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const reduced = await acrossEachStart(page, starts);
  expect.soft(Object.fromEntries(Object.entries(reduced).map(([k, s]) => [k, s?.running]))).toEqual({
    "Forward into newsDesk": [],
    "Back out of newsDesk": [],
    "Forward into dashboard": [],
    "Back out of dashboard": [],
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // In each era: a frame of the replay, its longest card opened whole, Era 1's longest card and a country's details.
  const run = newRun("replay-eras");
  const { longest } = await pageDeck(page);
  const sameCard: Record<string, { card: Box }> = {};
  const sameCountry: Record<string, { country: string; box: Box }> = {};
  for (const [era, theme] of ERA_THEMES.entries()) {
    const end = (starts[era + 1] ?? last + 1) - 1;
    // A frame inside the era, a few moves from its start, as a replay opened mid-era shows it.
    await stepTo(page, { move: Math.min(starts[era]! + 3, end) });
    expect(await themeNow(page)).toBe(theme);
    await checkState(page, testInfo, run, inTheme(theme, "replay"));
    sameCountry[theme] = await countryDetailsBox(page);
    // The era's end shows the most of its cards: in the hands, Discard, Removed or the log.
    await stepTo(page, { move: end });
    const eraId = ERAS[era]!;
    const name = longest[eraId]!;
    const where = await openCardNamed(page, name);
    expect.soft(where, `${name} (${eraId}'s longest rules text) shows at move ${end}`).not.toBeNull();
    if (where !== null) {
      await checkState(page, testInfo, run, inTheme(theme, "longest card text opened whole"));
      await closeLifted(page);
    }
    if ((await openCardNamed(page, longest["era-1"]!)) !== null) {
      const card = await liftedBox(page);
      const top = (await page.locator(".game-top").boundingBox())!;
      expect
        .soft(card.y, `${theme}: the card opened whole starts below the status strip`)
        .toBeGreaterThanOrEqual(Math.floor(top.y + top.height));
      sameCard[theme] = { card };
      await closeLifted(page);
    }
  }

  // The same card opened whole keeps its left edge, width and bottom edge in every theme. Its height is as its text
  // needs (screen-layout.md), and Era 1's monospace lettering puts the same text on more lines, so the height may
  // differ; the card still shows whole, unscrolled (checkState) and clear of the status strip (above).
  // Decision (architect), #785.
  expect.soft(Object.keys(sameCard), "Era 1's longest card opened in every era").toEqual([...ERA_THEMES]);
  const edges = Object.fromEntries(
    Object.entries(sameCard).map(([t, { card }]) => [t, { card: { ...card, y: card.y + card.height, height: 0 } }]),
  );
  expect.soft(movedBetween(edges), "the card's left edge, width and bottom edge (as y)").toEqual([]);
  expect.soft(new Set(Object.values(sameCountry).map((c) => c.country)).size, "the same country each time").toBe(1);
  expect
    .soft(movedBetween(Object.fromEntries(Object.entries(sameCountry).map(([t, c]) => [t, { details: c.box }]))))
    .toEqual([]);
  expect.soft(movedAcrossThemes(run, ["replay"], ERA_THEMES, ["banner"])).toEqual([]);
  await finish(testInfo, run, REPLAY_STATES);
});
