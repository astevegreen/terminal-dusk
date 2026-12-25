// Test helpers for map games (A11a, issue #359; A11b, #360): small rulesets whose cards move Escalation or spend
// event points, dealt with the test map, and first-deck games with the real cards on the test map or the six-region
// map (A14, issue #439).
import {
  FIRST_DECK_RULESET,
  FIRST_DECK_SCENARIO,
  ERA_1_CARDS,
  SCENARIO_2025_2027,
  scenarioSetup,
} from "@terminal-dusk/content/first-deck";
import { SIX_REGION_MAP_SCENARIO, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { Ruleset, Setup, Step } from "@terminal-dusk/engine";
import { applyTo, dealGame, ninetyCards } from "./testGames.ts";
import type { TestState } from "./testGames.ts";

/** A fresh copy of the test map, starting influence included. */
export const testMap = (): NonNullable<Setup["map"]> => scenarioSetup(TEST_MAP_SCENARIO).map!;

/** The test map scenario's first era and a fresh copy of its map, for dealGame. */
const onTestMap = (): Pick<Setup, "firstEra" | "map"> => ({ firstEra: TEST_MAP_SCENARIO.firstEra!, map: testMap() });

/**
 * Card i's effect, by i % 6: 0 raises Escalation by 1, 1 raises it by 2, 2 lowers it by 1, 3 asks LIO a yes/no and
 * then raises it by 1 (so a state can pause mid-card), and 4 and 5 do nothing.
 */
function effectOf(i: number): Step[] {
  switch (i % 6) {
    case 0:
      return [{ op: "escalate", by: 1 }];
    case 1:
      return [{ op: "escalate", by: 2 }];
    case 2:
      return [{ op: "escalate", by: -1 }];
    case 3:
      return [
        { op: "choose", who: "lio", decision: { kind: "yesNo" }, bind: "a" },
        { op: "escalate", by: 1 },
      ];
    default:
      return [];
  }
}

/** Ninety cards: ops 0-4, affiliations in turn, and the Escalation moves of effectOf. */
export const escalationRuleset = ninetyCards("ai-escalation-test", "x", effectOf);

/** A game of escalationRuleset from `seed` on the test map, dealt by dealGame. Four turns by default. */
export function newMapGame(seed: number, turns = 4): TestState {
  return dealGame(escalationRuleset, "ai-map", seed, turns, onTestMap());
}

/**
 * Ninety cards that all print 0 ops, every other one with a "both get 1" event line (A11b, issue #360): LIO spends
 * 1 point, then SAE does. With no ops to play for, every placement in these games comes from an event line.
 */
export const pointsRuleset: Ruleset = (() => {
  const rules = ninetyCards("ai-points-test", "p", (i) =>
    i % 2 === 0
      ? [
          { op: "spendPoints", side: "lio", amount: 1 },
          { op: "spendPoints", side: "sae", amount: 1 },
        ]
      : [],
  );
  return { ...rules, cards: rules.cards.map((card) => ({ ...card, ops: 0 })) };
})();

/** A game of pointsRuleset from `seed` on the test map, dealt by dealGame. Four turns by default. */
export function newPointsMapGame(seed: number, turns = 4): TestState {
  return dealGame(pointsRuleset, "ai-points", seed, turns, onTestMap());
}

/** The hand size and the plays a side makes each turn, where a test game's are not the scenario's. */
type Sizes = Partial<Pick<Setup, "handSize" | "playsPerTurn">>;

/** A first-deck game from `seed` set up as the host sets one up (firstDeckConfig), plus the test map. */
export function newFirstDeckMapGame(
  seed: number,
  map: NonNullable<Setup["map"]> = testMap(),
  sizes: Sizes = {},
): TestState {
  const name = `ai-first-deck-${seed}`;
  const setup: Setup = {
    seedHash: seedHash(name),
    hands: { lio: [], sae: [] },
    deck: ERA_1_CARDS.map((card) => card.id),
    ...scenarioSetup(FIRST_DECK_SCENARIO),
    ...sizes,
    map,
  };
  const made = createGame(FIRST_DECK_RULESET, setup, name);
  if (!made.ok) throw new Error(`createGame refused: ${made.error.code}`);
  return made.value.state;
}

/**
 * A first-deck game from `seed` on a fresh copy of the six-region map, starting influence included; `sizes` may change
 * its hands and plays.
 */
export const newSixRegionMapGame = (seed: number, sizes: Sizes = {}): TestState =>
  newFirstDeckMapGame(seed, scenarioSetup(SIX_REGION_MAP_SCENARIO).map!, sizes);

/** A 2025-2027 game (#601) from `seed`, set up as the host does: the scenario's 11 turns and eras on the six-region map. */
export function newScenario2025To2027Game(seed: number): TestState {
  const name = `ai-2025-2027-${seed}`;
  const setup: Setup = {
    seedHash: seedHash(name),
    hands: { lio: [], sae: [] },
    deck: ERA_1_CARDS.map((card) => card.id),
    ...scenarioSetup(SCENARIO_2025_2027),
    map: scenarioSetup(SIX_REGION_MAP_SCENARIO).map!,
  };
  const made = createGame(FIRST_DECK_RULESET, setup, name);
  if (!made.ok) throw new Error(`createGame refused: ${made.error.code}`);
  return made.value.state;
}

/**
 * `state` past the opening before turn 1 (#1073), when it has one: LIO bids its highest number and SAE its lowest, so
 * the bid never ties, the winner places second (#1097), and each side places on its list's first country. Turn 1's
 * opening cards wait next.
 */
export function pastOpening(rules: Ruleset, state: TestState): TestState {
  let now = state;
  while (now.public.opening !== undefined) {
    const decision = now.public.pending[0]!;
    const legal = legalAnswers(rules, now, decision.side);
    const last = (decision.kind === "bidContingency" && decision.side === "lio") || decision.kind === "openingOrder";
    const value = last ? legal.at(-1)! : legal[0]!;
    now = applyTo(rules, now, { decisionId: decision.id, side: decision.side, value }).state;
  }
  return now;
}
