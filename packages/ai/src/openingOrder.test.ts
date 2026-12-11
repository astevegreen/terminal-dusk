// The opening's order (#1097; docs/design/core-loop.md, "Before turn 1: the opening"): every tier answers the bid
// winner's choice to place first or second. Easy picks either at random from its seeded random; Medium and Hard play
// the opening out both ways and take the order that leaves them the better board, "second" on a tie (Decision
// (architect) on #1097).
import { apply, pendingFor, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { orderAnswer, orderValues } from "./openingOrder.ts";
import { createEasyPlayer, createHardPlayer, createMediumPlayer } from "./player.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame } from "./test/mapGames.ts";
import { WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

const rules = FIRST_DECK_RULESET;
const TIERS = { easy: createEasyPlayer, medium: createMediumPlayer, hard: createHardPlayer } as const;
const FIRST: AnswerValue = { kind: "openingOrder", place: "first" };
const SECOND: AnswerValue = { kind: "openingOrder", place: "second" };

/** `side`'s answer `value` to its waiting decision in `state`: the state after. */
function answered(state: TestState, side: Side, value: AnswerValue): TestState {
  const r = apply(rules, state, { decisionId: pendingFor(state, side)!.id, side, value });
  if (!r.ok) throw new Error(r.error.code);
  return r.value.state;
}

/** A six-region game at the bid winner's choice: `winner` bids its deck's highest number, the other its lowest. */
function atChoice(seed: number, winner: Side): TestState {
  let state = newSixRegionMapGame(seed);
  for (const side of ["lio", "sae"] as const) {
    const left = state.public.contingency[side].left;
    const value = side === winner ? Math.max(...left) : Math.min(...left);
    state = answered(state, side, { kind: "bidContingency", value });
  }
  if (state.public.opening?.winner !== winner) throw new Error(`seed ${seed}: ${winner} did not win the bid`);
  expect(pendingFor(state, winner)?.kind).toBe("openingOrder");
  return state;
}

describe("every AI tier answers the opening's order (#1097)", () => {
  it.each(["easy", "medium", "hard"] as const)(
    "%s, winning the bid as either side, answers first or second",
    (tier) => {
      for (const winner of ["lio", "sae"] as const) {
        const state = atChoice(3, winner);
        const value = TIERS[tier](rules, winner, 3)(viewFor(state, winner));
        expect([FIRST, SECOND]).toContainEqual(value);
      }
    },
    WHOLE_GAMES_MS,
  );

  it("Easy picks at random: across seeds it places first sometimes and second sometimes", () => {
    const picked = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const state = atChoice(seed, "lio");
      const value = createEasyPlayer(rules, "lio", seed)(viewFor(state, "lio"));
      if (value?.kind === "openingOrder") picked.add(value.place);
    }
    expect([...picked].sort()).toEqual(["first", "second"]);
  });
});

describe("Medium and Hard pick the order that plays out better (#1097)", () => {
  it.each([
    ["medium", MEDIUM_WEIGHTS],
    ["hard", HARD_WEIGHTS],
  ] as const)(
    "%s takes the order whose played-out opening leaves it the higher board value",
    (_, weights) => {
      for (const winner of ["lio", "sae"] as const) {
        for (const seed of [2, 5]) {
          const view = viewFor(atChoice(seed, winner), winner);
          const values = orderValues(rules, view, winner, weights, seededRandom(seed))!;
          expect(values.map((v) => v.answer)).toEqual([FIRST, SECOND]);
          const [first, second] = values.map((v) => v.value);
          const expected = first! > second! ? FIRST : SECOND;
          expect(orderAnswer(rules, view, winner, weights, seededRandom(seed))).toEqual(expected);
        }
      }
    },
    WHOLE_GAMES_MS,
  );

  it("a tie goes to second: with every board weight at 0 both orders are worth the same", () => {
    const flat = Object.fromEntries(Object.entries(MEDIUM_WEIGHTS).map(([k, v]) => [k, typeof v === "number" ? 0 : v]));
    const view = viewFor(atChoice(4, "sae"), "sae");
    const weights = flat as typeof MEDIUM_WEIGHTS;
    const values = orderValues(rules, view, "sae", weights, seededRandom(4))!;
    expect(values[0]!.value).toBe(values[1]!.value);
    expect(orderAnswer(rules, view, "sae", weights, seededRandom(4))).toEqual(SECOND);
  });

  it("the same seed and view always give the same order", () => {
    const view = viewFor(atChoice(6, "lio"), "lio");
    const answers = [1, 2, 3].map(() => createMediumPlayer(rules, "lio", 9)(view));
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
  });

  it("is null for any other decision", () => {
    const state = newSixRegionMapGame(1);
    expect(orderAnswer(rules, viewFor(state, "lio"), "lio", MEDIUM_WEIGHTS, seededRandom(1))).toBeNull();
  });
});
