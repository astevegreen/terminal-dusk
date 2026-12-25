// The shortcuts that keep Medium quick give what the long way gives (#1106): a board that differs in one country read
// from the one before it (boardValueWith), and an event with no raise of Escalation to come passed over
// (certainEventCrises). Checked on every state of whole seeded games, to the last digit: a rounding apart could
// change a close pick.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { SIDES } from "@terminal-dusk/engine";
import type { PublicState, Ruleset, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { boardValue, boardValueWith } from "./evaluate.ts";
import { certainEventCrises } from "./eventRest.ts";
import { seededRandom } from "./random.ts";
import { ESCALATION_MAX } from "./ruleNumbers.ts";
import { newFirstDeckMapGame, newSixRegionMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/** Every state after an answer in the games of `seeds` on both maps, played by Easy. */
function statesOf(seeds: readonly number[]): TestState[] {
  const found: TestState[] = [];
  for (const start of seeds.flatMap((seed) => [newFirstDeckMapGame(seed), newSixRegionMapGame(seed)])) {
    playEasy(FIRST_DECK_RULESET, start, EASY_WEIGHTS, seededRandom(9), {
      applied: (_before, after) => found.push(after),
    });
  }
  return found;
}

/** `pub` with `gain` added to `country`'s influence. */
const changed = (pub: PublicState, country: string, gain: Record<Side, number>): PublicState => ({
  ...pub,
  influence: pub.influence!.map((e) =>
    e.country === country ? { ...e, lio: e.lio + gain.lio, sae: e.sae + gain.sae } : e,
  ),
});

describe("boardValueWith", () => {
  it(
    "gives exactly boardValue's number for the board with that one country changed",
    () => {
      const gains = [
        { lio: 1, sae: 0 },
        { lio: 0, sae: 2 },
        { lio: 3, sae: -1 },
        { lio: 0, sae: 0 },
      ];
      for (const [i, { public: pub }] of statesOf([1]).entries()) {
        const side = SIDES[i % 2]!;
        const gain = gains[i % gains.length]!;
        const boardWith = boardValueWith(pub, side, MEDIUM_WEIGHTS);
        for (const { country } of pub.influence!) {
          expect(boardWith(country, gain)).toBe(boardValue(changed(pub, country, gain), side, MEDIUM_WEIGHTS));
        }
      }
    },
    WHOLE_GAMES_MS,
  );

  it("gives the board as it is for a country the map does not have, and 0 on a map with no scoring", () => {
    const pub = newSixRegionMapGame(1).public;
    const one = { lio: 1, sae: 0 };
    expect(boardValueWith(pub, "lio", MEDIUM_WEIGHTS)("nowhere", one)).toBe(boardValue(pub, "lio", MEDIUM_WEIGHTS));
    const map = { ...pub.map! };
    delete map.scoring;
    const plain: PublicState = { ...pub, map };
    expect(boardValueWith(plain, "lio", MEDIUM_WEIGHTS)(pub.influence![0]!.country, one)).toBe(0);
  });
});

describe("certainEventCrises", () => {
  it(
    "counts the same crises when it cannot tell that no raise is to come",
    () => {
      // An era's event that raises Escalation makes it walk every event through; none starts inside one.
      const walked: Ruleset = {
        ...FIRST_DECK_RULESET,
        eraEvents: [{ id: "x-raise", era: "none", effect: [{ op: "escalate", by: 1 }] }],
      };
      // Escalation one step under the top, where any raise is a crisis.
      const states = statesOf([1, 2, 3, 4, 5, 6]);
      const high = states.map((s): TestState => ({ ...s, public: { ...s.public, escalation: ESCALATION_MAX - 1 } }));
      let crises = 0;
      for (const state of [...states, ...high]) {
        for (const side of SIDES) {
          const quick = certainEventCrises(FIRST_DECK_RULESET, state, side);
          expect(quick).toBe(certainEventCrises(walked, state, side));
          crises += quick;
        }
      }
      expect(crises).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );
});
