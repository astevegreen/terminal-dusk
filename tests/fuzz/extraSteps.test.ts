// The steps real cards use that the base fuzz cards leave out (extraSteps.ts): discardFromHand in its three forms,
// escalate up and down, addToNumber and the atLeast, atMost and equals tests. Random games with them, half on the
// content test map (where Escalation moves), run every check at every step, and reach every kind and branch. A
// discard can empty a hand mid-turn, and the side then passes the rest of its plays (docs/design/core-loop.md, "No
// card left"): the games reach that too.
import { describe, expect, it } from "vitest";
import { eventsIn, withSteps } from "./coverage.ts";
import type { StepWatcher } from "./coverage.ts";
import { announcedExtra, EXTRA_KINDS, extraStepsRuleset } from "./extraSteps.ts";
import type { ExtraKind } from "./extraSteps.ts";
import { mapGameCount, playGame, randomChooser, randomGame } from "./play.ts";
import type { GameRecord } from "./play.ts";
import { seededRng } from "./random.ts";
import { onTestMap } from "./testMap.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const GAMES = mapGameCount(process.env["FUZZ_GAMES"]);

type Counts = Record<ExtraKind | "cardsDiscarded" | "escalationChanged" | "playPassed", number>;

/**
 * Extra-steps game `game`: fuzz game `game`'s setup, on the test map when `game` is even, played at random. The hands
 * get no room for the discards, so a discard can leave a side no card for a play it owes.
 */
function playExtraGame(game: number, watch?: StepWatcher): GameRecord {
  const rng = seededRng(game);
  const { setup, seed } = randomGame(rng, game);
  const label = `Extra-steps game ${game} (playExtraGame(${game}) in extraSteps.test.ts plays it again)`;
  const chooser = randomChooser(extraStepsRuleset, rng);
  return playGame(extraStepsRuleset, label, game % 2 === 0 ? onTestMap(setup) : setup, seed, chooser, watch).record;
}

describe("the extra steps in random games", () => {
  it("every extra step kind is on LIO, SAE and neutral cards", () => {
    for (const kind of EXTRA_KINDS.filter((k) => !k.includes(":then") && !k.includes(":else"))) {
      const on = extraStepsRuleset.cards.filter((card) =>
        card.effect.some((step) => step.op === "marker" && step.label === `extra:${kind}`),
      );
      expect(new Set(on.map((card) => card.affiliation)), kind).toEqual(new Set(["lio", "sae", "neutral"]));
    }
  });

  it("each step's settings vary across the cards: both sides discard, escalate up by 1 and 2, every amount added", () => {
    const steps = extraStepsRuleset.cards.flatMap((card) => card.effect);
    const discarded = (chosenBy: string | undefined): Set<string> =>
      new Set(steps.flatMap((s) => (s.op === "discardFromHand" && s.chosenBy === chosenBy ? [s.side] : [])));
    for (const chosenBy of [undefined, "owner", "player"]) {
      expect(discarded(chosenBy), `discard chosen by ${chosenBy ?? "random"}`).toEqual(new Set(["lio", "sae"]));
    }
    const ups = new Set(steps.flatMap((s) => (s.op === "escalate" && s.by > 0 ? [s.by] : [])));
    expect(ups).toEqual(new Set([1, 2]));
    const amounts = new Set(steps.flatMap((s) => (s.op === "addToNumber" ? [s.amount] : [])));
    expect(amounts).toEqual(new Set([2, -1, 1, -2]));
  });

  it(
    `plays ${GAMES} games to the end, every check at every step, and reaches every extra step and branch and a pass`,
    () => {
      const counts = Object.fromEntries(
        [...EXTRA_KINDS, "cardsDiscarded", "escalationChanged", "playPassed"].map((k) => [k, 0]),
      ) as Counts;
      for (let game = 1; game <= GAMES; game++) {
        // playGame runs every check on every step and throws with the game's record if one fails; the counts read
        // the events of the steps that pass kept, not a replay of its record.
        const { steps } = withSteps((watch) => playExtraGame(game, watch));
        for (const event of eventsIn(steps)) {
          const kind = announcedExtra(event);
          if (kind !== null) counts[kind]++;
          if (event.kind === "cardsDiscarded" || event.kind === "escalationChanged" || event.kind === "playPassed") {
            counts[event.kind]++;
          }
        }
      }
      for (const [what, n] of Object.entries(counts)) expect(n, what).toBeGreaterThan(0);
    },
    Math.max(120_000, GAMES * 300),
  );
});
