// TEST-ONLY FIXTURES, never game content: the fuzz cards with the card overhaul's new steps (#1106, plan step 3),
// which no real card uses yet: points limited to regions or countries, and points that only place influence, at most
// once per country or at a flat cost; influence added to or removed from a named country, by a reaction too; and moves of the score. A ruleset of its own, so
// the games other suites record keep their decisions.
// They name the content test map's regions and countries, and one country it lacks.
import type { Ruleset, Side, Step } from "@terminal-dusk/engine";
import { deepFreeze } from "./deepFreeze.ts";
import { ruleset } from "./play.ts";

/** Fuzz card `i`'s new step: the kinds take turns, and the side changes with each round, so both sides get each. */
function newStepsOf(i: number): Step[] {
  const kinds = 11;
  const side: Side = Math.floor(i / kinds) % 2 === 0 ? "lio" : "sae";
  const spend = { op: "spendPoints", side } as const;
  const border = { countries: ["test-b2", "test-c1", "test-c2", "test-f1"] };
  switch (i % kinds) {
    case 0:
      return [{ ...spend, amount: 2, in: { regions: ["test-a", "test-c"] } }];
    case 1:
      return [{ ...spend, amount: 3, in: { countries: ["test-c1", "test-e1", "test-a1"] } }];
    case 2:
      return [{ ...spend, amount: 2, in: { regions: ["test-c", "test-f"] }, placeOnly: true }];
    case 3:
      return [{ ...spend, amount: 3, in: border, placeOnly: true, oncePerCountry: true }];
    case 4:
      return [{ ...spend, amount: 3, placeOnly: true, flatCost: true }];
    case 5:
      return [{ ...spend, amount: 4, in: border, placeOnly: true, oncePerCountry: true, flatCost: true }];
    case 6:
      return [{ ...spend, amount: 2, in: { countries: ["nowhere"] } }];
    case 7:
      return [
        { op: "addInfluence", side, country: "test-c1", amount: 1 + (i % 3) },
        {
          op: "trigger",
          hook: "cardPlayed",
          do: [{ op: "removeInfluence", side, country: "test-c1", amount: 1 }],
          duration: { kind: "turnEnd" },
        },
      ];
    case 8:
      return [
        { op: "removeInfluence", side, country: "test-c1", amount: 2 },
        { op: "removeInfluence", side, country: "nowhere", amount: 1 },
      ];
    case 9:
      return [
        { op: "moveScore", towards: side, by: i % 2 === 0 ? 1 : 2 },
        {
          op: "trigger",
          hook: "turnEnd",
          do: [{ op: "moveScore", towards: side, by: 1 }],
          duration: { kind: "turnEnd" },
        },
      ];
    default:
      return [
        {
          op: "trigger",
          hook: "turnEnd",
          do: [
            { ...spend, amount: 1, in: { regions: ["test-c"] } },
            { op: "addInfluence", side, country: "test-c2", amount: 1 },
          ],
          duration: { kind: "turnEnd" },
        },
      ];
  }
}

/** The ruleset random games play: each fuzz card's own effect, then its new step. */
export const newStepsRuleset: Ruleset = deepFreeze({
  ...ruleset,
  id: "fuzz-new-steps-ruleset",
  cards: ruleset.cards.map((card, i) => ({ ...card, effect: [...card.effect, ...newStepsOf(i)] })),
});
