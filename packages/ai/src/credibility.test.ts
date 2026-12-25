// Medium and Hard weigh Credibility (#1151; docs/design/map-and-points.md, "Escalation": Credibility and "When nothing
// is owed"). On fixed six-region views: a side short of its requirement on its last play of the turn intervenes when a
// legal target exists and the intervention beats the gap's cost; it weighs nothing when it owes nothing (no target all
// turn, the game played for it, or the requirement met at the turn's highest Escalation); Easy is unchanged.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { legalAnswers, reconstruct, viewFor } from "@terminal-dusk/engine";
import type { ActionOptions, AnswerValue, CredibilityTurn, PublicState, Side } from "@terminal-dusk/engine";
import { describe, expect, it, vi } from "vitest";
import { credibilityRisk, credibilityShort, gapCost } from "./credibility.ts";
import { easyAnswer } from "./easy.ts";
import { guessHidden } from "./guess.ts";
import { hardAnswer } from "./hard.ts";
import { mediumAnswer, scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { rollout } from "./rollout.ts";
import { newSixRegionMapGame, pastOpening } from "./test/mapGames.ts";
import { applyTo } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import type { Scored } from "./medium.ts";
import type { MediumWeights } from "./types.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

// One known game, played on the frozen deck (content/src/test/frozenDeck.ts), so a card change does not move it (#1106).
vi.mock("@terminal-dusk/content/first-deck", () => import("@terminal-dusk/content/test/frozen-deck"));

const rules = FIRST_DECK_RULESET;
/** Medium as it was before #1151: Credibility not weighed. */
const UNAWARE: MediumWeights = { ...MEDIUM_WEIGHTS, credibility: 0 };
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Six-region game 3, played on with the first legal answer each time (no AI, so the view stays fixed whatever the
 * weights), to answer 27 (game 1 to answer 30, then game 12 to answer 24, until the card overhaul changed the cards
 * in two batches, #1106):
 * LIO's action menu on its last play of turn 1, at Escalation 2, having spent nothing on
 * interventions, with 2 points and interventions on offer. The band at 0-4 asks for 2.
 */
function lastPlayMenu(): TestState {
  let state = pastOpening(rules, newSixRegionMapGame(3));
  for (let step = 0; step < 27; step++) {
    const decision = state.public.pending[0]!;
    const value = legalAnswers(rules, state, decision.side)[0]!;
    state = applyTo(rules, state, { decisionId: decision.id, side: decision.side, value }).state;
  }
  return state;
}

/** `state` with LIO's own Contingency deck holding just `numbers`, in that order. */
const withLioDeck = (state: TestState, numbers: number[]): TestState => ({
  ...state,
  public: {
    ...state.public,
    contingency: { ...state.public.contingency, lio: { cards: [...numbers], left: [...numbers] } },
  },
  secret: { ...state.secret, contingency: { ...state.secret.contingency, lio: [...numbers] } },
});

/** `state` with its public part changed by `change`. */
const withPublic = (state: TestState, change: Partial<PublicState>): TestState => ({
  ...state,
  public: { ...state.public, ...change },
});

/** `state` with this turn's Credibility record changed by `change`. */
const withTurn = (state: TestState, change: Partial<CredibilityTurn>): TestState =>
  withPublic(state, { credibilityTurn: { ...state.public.credibilityTurn!, ...change } });

const menuOf = (state: TestState): ActionOptions => state.public.pending[0]!.options as ActionOptions;
const scores = (state: TestState, side: Side, weights: MediumWeights): Scored[] =>
  scoredAnswers(rules, viewFor(state, side), side, weights, seededRandom(7))!;
const isIntervention = (s: Scored): boolean => s.answer.kind === "chooseAction" && s.answer.action === "intervene";

describe("Medium and Hard weigh Credibility (#1151)", () => {
  it("the fixed view is what the tests say: LIO's last play of turn 1, 2 short at Escalation 2, interventions offered", () => {
    const state = lastPlayMenu();
    const pub = state.public;
    expect(pub.pending[0]).toMatchObject({ side: "lio", kind: "chooseAction" });
    expect([pub.turn, pub.escalation, pub.playsMade, pub.playsPerTurn]).toEqual([1, 2, 3, 2]);
    expect(pub.credibility?.lio).toBe(0);
    expect(menuOf(state)).toMatchObject({ points: 2, actions: expect.arrayContaining(["place", "intervene"]) });
    expect(credibilityShort(pub, "lio")).toBe(2);
    expect(MEDIUM_WEIGHTS.credibility).toBeGreaterThan(0);
  });

  it("short on its last play with low draws left, Medium places when unaware and intervenes when aware; so does Hard", () => {
    // Unaware, Medium weighs every draw its deck can give (#1164, A4), so its answer no longer turns on the guess: with
    // only 1-3 left, a 2-point intervention rarely pays and placing wins on every guess. Aware, the gap it heads for
    // makes the intervention (which meets the requirement whatever its result) the better answer.
    const view = viewFor(withLioDeck(lastPlayMenu(), [1, 2, 3]), "lio");
    const seeds = [...SEEDS, 9, 10, 11, 12];
    for (const seed of seeds) {
      expect(mediumAnswer(rules, view, "lio", UNAWARE, seededRandom(seed))).toEqual({
        kind: "chooseAction",
        action: "place",
      });
      expect(mediumAnswer(rules, view, "lio", MEDIUM_WEIGHTS, seededRandom(seed))).toMatchObject({
        kind: "chooseAction",
        action: "intervene",
      });
      expect(hardAnswer(rules, view, "lio", HARD_WEIGHTS, seededRandom(seed))).toMatchObject({
        kind: "chooseAction",
        action: "intervene",
      });
    }
  });

  it("weighs the gap, it does not obey it: every answer that leaves it short loses exactly the gap's cost, the rest nothing", () => {
    const state = lastPlayMenu();
    const cost = gapCost(state.public, MEDIUM_WEIGHTS);
    expect(cost).toBe(MEDIUM_WEIGHTS.credibility! * MEDIUM_WEIGHTS.region * state.public.map!.credibility!.gap);
    const unaware = scores(state, "lio", UNAWARE);
    const aware = scores(state, "lio", MEDIUM_WEIGHTS);
    for (const [i, entry] of aware.entries()) {
      // A 2-point intervention meets the requirement whatever its result; anything else leaves LIO 2 short.
      const loss = isIntervention(entry) ? 0 : cost;
      expect(entry.score).toBeCloseTo(unaware[i]!.score - loss, 9);
    }
  });

  it("weighs nothing when the requirement is met at the turn's highest Escalation, even after Escalation fell", () => {
    // The turn touched 5 (nothing owed at 5-6) and Escalation has since fallen back to 2.
    const state = withTurn(lastPlayMenu(), { highest: 5 });
    expect(credibilityShort(state.public, "lio")).toBe(0);
    expect(scores(state, "lio", MEDIUM_WEIGHTS)).toEqual(scores(state, "lio", UNAWARE));
    for (const seed of SEEDS) {
      const view = viewFor(state, "lio");
      expect(mediumAnswer(rules, view, "lio", MEDIUM_WEIGHTS, seededRandom(seed))).toEqual(
        mediumAnswer(rules, view, "lio", UNAWARE, seededRandom(seed)),
      );
    }
  });

  it("weighs nothing when the intervention points it has spent already meet the requirement", () => {
    const state = withPublic(lastPlayMenu(), { credibility: { lio: 2, sae: 0 } });
    expect(scores(state, "lio", MEDIUM_WEIGHTS)).toEqual(scores(state, "lio", UNAWARE));
  });

  it("weighs nothing when it has had no intervention target all turn: the rival holds nothing it could intervene in", () => {
    const start = lastPlayMenu();
    const menu = menuOf(start);
    // SAE's influence taken off the map, so LIO has no target now or earlier this turn, and the menu offers none.
    const influence = start.public.influence!.map((entry) => ({ ...entry, sae: 0 }));
    const options: ActionOptions = { ...menu, actions: menu.actions.filter((a) => a !== "intervene"), targets: [] };
    const pending = [{ ...start.public.pending[0]!, options }];
    const state = withTurn(withPublic(start, { influence, pending }), { target: [] });
    expect(credibilityShort(state.public, "lio")).toBe(0);
    expect(scores(state, "lio", MEDIUM_WEIGHTS)).toEqual(scores(state, "lio", UNAWARE));
  });

  it("weighs nothing in a turn the game played for it (a stand-in answered after the opening)", () => {
    const state = withTurn(lastPlayMenu(), { excused: ["lio"] });
    expect(credibilityShort(state.public, "lio")).toBe(0);
    expect(scores(state, "lio", MEDIUM_WEIGHTS)).toEqual(scores(state, "lio", UNAWARE));
  });

  it("Hard's rollouts count the gap they end heading for: a placement loses the gap's cost, an intervention nothing", () => {
    const view = viewFor(lastPlayMenu(), "lio");
    const state = reconstruct(view, guessHidden(rules, view, "lio", seededRandom(1)));
    const place: AnswerValue = { kind: "chooseAction", action: "place" };
    const intervene = legalAnswers(rules, state, "lio").find(
      (a) => a.kind === "chooseAction" && a.action === "intervene",
    )!;
    const valued = (answer: AnswerValue, weights: MediumWeights): number =>
      rollout(rules, state, "lio", answer, weights, 0, seededRandom(3)).value;
    const cost = gapCost(state.public, HARD_WEIGHTS);
    expect(cost).toBeGreaterThan(0);
    expect(valued(place, HARD_WEIGHTS)).toBeCloseTo(valued(place, { ...HARD_WEIGHTS, credibility: 0 }) - cost, 9);
    expect(valued(intervene, HARD_WEIGHTS)).toBe(valued(intervene, { ...HARD_WEIGHTS, credibility: 0 }));
  });

  it("charges a whole gap with no play left, and only the later share while a later play holds a card that covers it", () => {
    const pub = lastPlayMenu().public;
    const cost = gapCost(pub, MEDIUM_WEIGHTS);
    const covering = rules.cards.find((c) => c.ops >= 2)!.id;
    const small = rules.cards.find((c) => c.ops === 1)!.id;
    // LIO's last play (3 made): a whole gap, whatever it holds.
    expect(credibilityRisk(rules, pub, [covering], "lio", MEDIUM_WEIGHTS)).toBe(cost);
    // LIO's first play (1 made): one more to come.
    const first = { ...pub, playsMade: 1 };
    expect(credibilityRisk(rules, first, [covering, small], "lio", MEDIUM_WEIGHTS)).toBe(
      MEDIUM_WEIGHTS.credibilityLater! * cost,
    );
    expect(credibilityRisk(rules, first, [small], "lio", MEDIUM_WEIGHTS)).toBe(cost);
  });

  it("a map without Credibility weighs nothing", () => {
    const pub = lastPlayMenu().public;
    const map = JSON.parse(JSON.stringify(pub.map)) as NonNullable<PublicState["map"]>;
    delete map.credibility;
    expect(credibilityRisk(rules, { ...pub, map }, [], "lio", MEDIUM_WEIGHTS)).toBe(0);
  });

  it("Easy is unchanged: its answers at the menu are the same short of the requirement or with it met", () => {
    const short = viewFor(lastPlayMenu(), "lio");
    const met = viewFor(withPublic(lastPlayMenu(), { credibility: { lio: 2, sae: 0 } }), "lio");
    for (const seed of SEEDS) {
      expect(easyAnswer(rules, short, "lio", EASY_WEIGHTS, seededRandom(seed))).toEqual(
        easyAnswer(rules, met, "lio", EASY_WEIGHTS, seededRandom(seed)),
      );
    }
    expect(EASY_WEIGHTS).not.toHaveProperty("credibility");
  });
});
