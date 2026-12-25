// How much work one of Medium's answers takes (#1106), counted instead of timed: a stopwatch depends on how busy the
// machine is, so medium.test.ts's time limit (Decision 8) fails only now and then once answers have become several
// times slower. These count what an answer asks of the rules, which is the same on every machine, in the same whole
// six-region games, with the shipped cards, as new cards are what made it slow. A card that sends an answer over a
// ceiling makes Medium slow for a player on a phone: look for the same thing worked out twice before anything else.
import * as engine from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it, vi } from "vitest";
import { mediumAnswer } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { once, WHOLE_GAMES_MS } from "./test/shared.ts";
import type { MediumWeights } from "./types.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

vi.mock("@terminal-dusk/engine", async (load) => {
  const real = await load<typeof engine>();
  return { ...real, apply: vi.fn(real.apply), reconstruct: vi.fn(real.reconstruct) };
});
const apply = vi.mocked(engine.apply);
const reconstruct = vi.mocked(engine.reconstruct);

/** The most answers one of Medium's answers may try by the rules: 1,993 when this was set, 5,764 before. */
const MOST_APPLIED = 4000;
/** The most of them that may ask again what the same answer to the same state did: 0.2% when set, 5% before. */
const MOST_AGAIN = 0.01;
/** The most states an answer may rebuild from the view: its guess, and one for each number its deck can draw first. */
const MOST_REBUILT = 16;

/**
 * What one answer asked of the rules: answers tried, those tried on the same state before, states rebuilt, and, after
 * an action, the most placements tried for one state of a spend (placedPerState).
 */
type Work = { applied: number; again: number; rebuilt: number; placed: number };

/**
 * The most placements at a cost of 1 the answer tried by the rules on one state of a spend with 2 points or more. Each
 * of those only adds 1 influence and asks again, so one tells what the rest do (medium.ts, placementValues).
 */
function placedPerState(): number {
  const tried = new Map<object, number>();
  for (const [, state, given] of apply.mock.calls) {
    const waiting = state.public.pending[0];
    const value = "value" in given ? given.value : null;
    if (value?.kind !== "placeInfluence" || waiting?.kind !== "placeInfluence") continue;
    if ((waiting.options as { points: number }).points < 2) continue;
    if (engine.placementCost(state.public, waiting.side, value.country) !== 1) continue;
    tried.set(state, (tried.get(state) ?? 0) + 1);
  }
  return Math.max(0, ...tried.values());
}

/** How many of the calls to `apply` gave an answer to a state it had been given to before. */
function triedAgain(): number {
  const tried = new Map<object, Set<string>>();
  let again = 0;
  for (const [, state, answer] of apply.mock.calls) {
    const before = tried.get(state) ?? new Set<string>();
    const key = JSON.stringify(answer);
    if (before.has(key)) again++;
    tried.set(state, before.add(key));
  }
  return again;
}

/** The work of every answer in six-region games 1 and 2, the ones medium.test.ts times, played by Medium. */
const played = once((): Work[] => {
  const all: Work[] = [];
  const counted = (rules: Ruleset, view: PlayerView, side: Side, weights: MediumWeights, random: () => number) => {
    apply.mockClear();
    reconstruct.mockClear();
    const answer: AnswerValue | null = mediumAnswer(rules, view, side, weights, random);
    const choosing = view.public.pending.find((d) => d.side === side)?.kind === "chooseAction";
    all.push({
      applied: apply.mock.calls.length,
      again: triedAgain(),
      rebuilt: reconstruct.mock.calls.length,
      placed: choosing ? placedPerState() : 0,
    });
    return answer;
  };
  for (const seed of [1, 2]) {
    const name = `six-region game ${seed}`;
    playEasy(FIRST_DECK_RULESET, newSixRegionMapGame(seed), MEDIUM_WEIGHTS, seededRandom(9), {
      name,
      answerWith: counted,
    });
  }
  return all;
});

describe("the work in one of Medium's answers", () => {
  it(
    `tries no more than ${MOST_APPLIED} answers by the rules`,
    () => {
      expect(Math.max(...played().map((w) => w.applied))).toBeLessThanOrEqual(MOST_APPLIED);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "hardly ever asks the rules twice what the same answer to the same state does",
    () => {
      const total = (part: (w: Work) => number): number => played().reduce((sum, w) => sum + part(w), 0);
      const applied = total((w) => w.applied);
      expect(applied).toBeGreaterThan(0);
      expect(total((w) => w.again) / applied).toBeLessThan(MOST_AGAIN);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "after an action, asks the rules about one placement of a spend with a point left over, not about each country",
    () => {
      expect(Math.max(...played().map((w) => w.placed))).toBe(1);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "rebuilds the hidden cards once for each draw it weighs, not once more for every country",
    () => {
      const rebuilt = played().map((w) => w.rebuilt);
      expect(Math.max(...rebuilt)).toBeGreaterThan(1);
      expect(Math.max(...rebuilt)).toBeLessThanOrEqual(MOST_REBUILT);
    },
    WHOLE_GAMES_MS,
  );
});
