// Medium weighs what a play's event does (card overhaul, #1106): a card play is worth what it comes to, by the real
// rules run on Medium's own guess (eventLook.ts), and so is a yes or no inside an event. The cards here are test cards.
import { TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, GameEvent, Ruleset, Side, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { mediumAnswer, scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { rollout } from "./rollout.ts";
import { crisisCost } from "./safety.ts";
import { testMap } from "./test/mapGames.ts";
import { firstWaiting } from "./test/playEasy.ts";
import { applyTo, dealGame, ninetyCards } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";
import { CRISIS_ON_BOARD } from "./worth.ts";

const QUIET = { ...MEDIUM_WEIGHTS, noise: 0 };
const spend = (side: Side, amount: number): Step => ({ op: "spendPoints", side, amount });
const drawThen = (value: number, then: Step[], otherwise: Step[]): Step[] => [
  { op: "drawContingency", side: "sae", bind: "n" },
  { op: "if", cond: { op: "atLeast", var: "n", value }, then, else: otherwise },
];
/** Both sides say yes or no at once; `then` follows SAE's yes, and LIO's yes gives LIO 1 point. */
const askBoth = (then: Step[]): Step[] => [
  { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "a" },
  { op: "if", cond: { op: "yes", var: "a", side: "sae" }, then },
  { op: "if", cond: { op: "yes", var: "a", side: "lio" }, then: [spend("lio", 1)] },
];
const pointsChange = (add: number): Step => ({
  op: "modifier",
  mod: { hook: "opsValue", side: "sae", add, min: 1 },
  duration: { kind: "turnEnd" },
});
const ask = (then: Step[], otherwise: Step[]): Step[] => [
  { op: "choose", who: "sae", decision: { kind: "yesNo" }, bind: "a" },
  { op: "if", cond: { op: "yes", var: "a" }, then, else: otherwise },
];

/** Test cards by id: card i has ops i % 5 and belongs to LIO, SAE and nobody in turn. The rest have no event. */
const EFFECTS: Record<string, Step[]> = {
  // SAE's own, 1 op.
  v17: [spend("sae", 5)],
  v32: [spend("lio", 5)],
  v47: drawThen(4, [spend("sae", 6)], []),
  v62: [{ op: "modifier", mod: { hook: "opsValue", side: "sae", add: 3 }, duration: { kind: "turnEnd" } }],
  v77: [{ op: "trigger", hook: "turnEnd", do: [spend("sae", 5)], duration: { kind: "turnEnd" } }],
  // SAE's own, no ops: two draws with a spend between them; its own crisis at Escalation 5.
  v11: [...drawThen(4, [spend("sae", 1)], [spend("lio", 1)]), ...drawThen(4, [spend("sae", 6)], [])],
  v26: [{ op: "escalate", by: 1 }],
  // SAE's own, no ops: the same points free, kept to one region, and kept to a country this map lacks.
  v41: [spend("sae", 5)],
  v56: [{ op: "spendPoints", side: "sae", amount: 5, placeOnly: true, in: { regions: ["test-f"] } }],
  v71: [{ op: "spendPoints", side: "sae", amount: 5, placeOnly: true, in: { countries: ["nowhere"] } }],
  // LIO's, 3 ops: the first gives LIO far more than its points are worth to SAE; the others change SAE's points.
  v19: [spend("lio", 8)],
  v34: [pointsChange(-2)],
  v49: [pointsChange(2)],
  // Neutral, 0 ops: yes or no for SAE.
  v6: ask([spend("sae", 3)], []),
  v21: ask([], [spend("sae", 3)]),
  v36: ask([spend("lio", 3)], []),
  v51: ask([], [spend("lio", 3)]),
  // Neutral, 0 ops: a yes or no for both sides at once, where yes is right for SAE, then where no is.
  v66: askBoth([spend("sae", 3)]),
  v81: askBoth([spend("lio", 3)]),
};
const rules: Ruleset = ninetyCards("ai-look-test", "v", (i): Step[] => EFFECTS[`v${i + 1}`] ?? []);
const card = (id: CardId) => rules.cards.find((c) => c.id === id)!;
/** SAE's own cards with no event: 1 op, and 2 for the spare. */
const [PLAIN, SPARE] = ["v2", "v8"];

/** A test-map game with SAE to play a card, holding just `hand`, at an Escalation that brings no crisis near. */
function saeToPlay(seed: number, hand: CardId[]): TestState {
  const start = dealGame(rules, "ai-look", seed, 4, { firstEra: TEST_MAP_SCENARIO.firstEra!, map: testMap() });
  const state = firstWaiting(rules, start, QUIET, seededRandom(seed), "playCardAs", "sae");
  const others = (ids: readonly CardId[]) => ids.filter((id) => !hand.includes(id));
  return {
    ...state,
    public: { ...state.public, escalation: 1, discard: others(state.public.discard), triggers: [], modifiers: [] },
    private: {
      lio: { ...state.private.lio, hand: others(state.private.lio.hand) },
      sae: { ...state.private.sae, hand },
    },
    secret: { ...state.secret, deck: others(state.secret.deck) },
  };
}

const play = (id: CardId, as: "event" | "points"): AnswerValue => ({ kind: "playCardAs", card: id, as });
/** Each play's score by `card/as`, without noise. */
function plays(state: TestState, weights = QUIET, seed = 5): Record<string, number> {
  const scored = scoredAnswers(rules, viewFor(state, "sae"), "sae", weights, seededRandom(seed))!;
  return Object.fromEntries(
    scored.map(({ answer, score }) => [answer.kind === "playCardAs" ? `${answer.card}/${answer.as}` : "", score]),
  );
}
const picks = (state: TestState, seed: number) =>
  mediumAnswer(rules, viewFor(state, "sae"), "sae", MEDIUM_WEIGHTS, seededRandom(seed));

/** `state` once SAE has given `value`. */
function afterPlay(state: TestState, value: AnswerValue): TestState {
  const { id: decisionId } = state.public.pending[0]!;
  return applyTo(rules, state, { decisionId, side: "sae", value }).state;
}

/** SAE's yes or no in the neutral card `id`, played for its event on seed `seed`'s board. */
function answerTo(id: CardId, seed: number): AnswerValue | null {
  const asked = afterPlay(saeToPlay(seed, [id, PLAIN]), play(id, "event"));
  expect(asked.public.pending.map((d) => [d.kind, d.side])).toEqual([["yesNo", "sae"]]);
  return picks(asked, seed);
}

describe("Medium weighs what a play's event does", () => {
  it("the test cards are what the tests say", () => {
    const of = (id: CardId) => [card(id).affiliation, card(id).ops];
    expect(["v17", "v32", "v47", "v62", "v77", PLAIN].map(of)).toEqual([
      ["sae", 1],
      ["sae", 1],
      ["sae", 1],
      ["sae", 1],
      ["sae", 1],
      ["sae", 1],
    ]);
  });

  it("plays its own card for an event that moves more influence than the card's points", () => {
    for (let seed = 1; seed <= 6; seed++) {
      expect(picks(saeToPlay(seed, ["v17", SPARE]), seed)).toEqual(play("v17", "event"));
    }
  });

  it("never plays its own card for an event that helps the rival", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const scores = plays(saeToPlay(seed, ["v32", PLAIN]));
      expect(scores["v32/points"]! - scores["v32/event"]!).toBeGreaterThan(MEDIUM_WEIGHTS.noise);
      expect(scores["v32/event"]!).toBeLessThan(scores[`${PLAIN}/event`]!);
    }
  });

  it("leaves a rival's card whose event outweighs its points, though it has more of them", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const state = saeToPlay(seed, ["v19", PLAIN, SPARE]);
      expect(card("v19").ops).toBeGreaterThan(card(PLAIN).ops);
      const scores = plays(state);
      expect(scores[`${PLAIN}/points`]! - scores["v19/points"]!).toBeGreaterThan(MEDIUM_WEIGHTS.noise);
    }
  });

  it("answers yes when yes helps it or no hurts it, and no the other way round", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const answers = ["v6", "v51", "v21", "v36"].map((id) => answerTo(id, seed));
      expect(answers).toEqual([true, true, false, false].map((yes) => ({ kind: "yesNo", yes })));
    }
  });

  it("counts a limit on where an event's points may go, by the rules' own list of countries", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const worth = plays(saeToPlay(seed, ["v41", "v56", "v71", "v86"]));
      expect(worth["v41/event"]).toBeGreaterThan(worth["v56/event"]!);
      expect(worth["v56/event"]).toBeGreaterThan(worth["v71/event"]!);
      // Points with nowhere to go are worth what v86 is, a card with no event.
      expect(worth["v71/event"]).toBeCloseTo(worth["v86/event"]!);
    }
  });

  it("chooses when a rival's event runs: before its points when it adds to them, after when it takes from them", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const picked = ["v49", "v34"].map((id) =>
        picks(afterPlay(saeToPlay(seed, [id, PLAIN]), play(id, "points")), seed),
      );
      expect(picked).toEqual(["before", "after"].map((event) => ({ kind: "rivalEventOrder", event })));
    }
  });

  it("a yes or no asked of both at once: the better answer, scored the same whatever the rival has said in secret", () => {
    for (const [id, yes] of [
      ["v66", true],
      ["v81", false],
    ] as const) {
      const asked = afterPlay(saeToPlay(2, [id, PLAIN]), play(id, "event"));
      const lio = asked.public.pending.find((d) => d.side === "lio")!;
      const said = [true, false].map((value) => {
        const answer = { decisionId: lio.id, side: "lio" as const, value: { kind: "yesNo" as const, yes: value } };
        return applyTo(rules, asked, answer).state;
      });
      const scores = [asked, ...said].map((state) =>
        scoredAnswers(rules, viewFor(state, "sae"), "sae", QUIET, seededRandom(5))!,
      );
      expect(scores[0]!.every((s) => Number.isFinite(s.score))).toBe(true);
      expect(scores[1]).toEqual(scores[0]);
      expect(scores[2]).toEqual(scores[0]);
      expect(picks(asked, 2)).toEqual({ kind: "yesNo", yes });
    }
  });

  it("charges the flat loss of a crisis a play brings once, beside the same play at a lower Escalation", () => {
    const state = saeToPlay(2, ["v26", PLAIN, SPARE]);
    const at = (escalation: number) => plays({ ...state, public: { ...state.public, escalation } });
    const loss = at(1)["v26/event"]! - at(5)["v26/event"]!;
    const cost = CRISIS_ON_BOARD + QUIET.crisis * crisisCost(state.public, "sae");
    // Besides that, only small terms differ: the safety score's own charge for the draw, and what Escalation closes.
    expect(loss).toBeGreaterThan(cost - 100);
    expect(loss).toBeLessThan(cost + 100);
  });

  it("on the game's last play, wins by placing rather than with its own crisis, though that ends the game sooner", () => {
    // SAE's own v5 has 4 points: placed one at a time, they reach the end answers later than an intervention.
    expect([card("v5").affiliation, card("v5").ops]).toEqual(["sae", 4]);
    const crises = (events: GameEvent[]) =>
      events.filter((e) => e.kind === "escalationCrisis" && e.side === "sae").length;
    for (let seed = 1; seed <= 4; seed++) {
      const start = saeToPlay(seed, ["v5"]);
      const { turns, playsPerTurn } = start.public;
      const last = { turn: turns, playsMade: 2 * playsPerTurn - 1, escalation: 5, score: 19 };
      let state = afterPlay({ ...start, public: { ...start.public, ...last } }, play("v5", "points"));
      const { id: decisionId } = state.public.pending[0]!;
      const scored = scoredAnswers(rules, viewFor(state, "sae"), "sae", QUIET, seededRandom(seed))!;
      const withCrisis = scored.filter(({ answer }) => {
        const after = applyTo(rules, state, { decisionId, side: "sae", value: answer });
        return crises(after.events) > 0;
      });
      const placing = scored.find(({ answer }) => answer.kind === "chooseAction" && answer.action === "place")!;
      expect(withCrisis.length).toBeGreaterThan(0);
      for (const { score } of withCrisis) expect(placing.score).toBeGreaterThan(score);
      while (state.public.status.kind === "active") {
        const decision = state.public.pending[0]!;
        const next = applyTo(rules, state, { decisionId: decision.id, side: "sae", value: picks(state, seed)! });
        expect(crises(next.events)).toBe(0);
        state = next.state;
      }
      expect(state.public.status).toMatchObject({ kind: "over", winner: "sae" });
    }
  });

  it("weighs a draw that comes after a spend by the odds too", () => {
    const state = saeToPlay(2, ["v11", PLAIN]);
    const left = [1, 2, 3, 4, 5, 6];
    const contingency = { ...state.public.contingency, sae: { cards: left, left } };
    const worths = [left, [6, 5, 4, 3, 2, 1], [4, 1, 5, 2, 6, 3]].flatMap((order) =>
      [1, 2, 3].map((seed) => {
        const secret = { ...state.secret, contingency: { ...state.secret.contingency, sae: order } };
        return plays({ ...state, public: { ...state.public, contingency }, secret }, QUIET, seed)["v11/event"]!;
      }),
    );
    for (const w of worths) expect(w).toBeCloseTo(worths[0]!);
  });

  it("weighs an event's draw by the numbers left in the deck, whatever order they lie in or Medium guesses", () => {
    const state = saeToPlay(2, ["v47", PLAIN]);
    const worth = (left: number[], order: number[], seed: number): number => {
      const contingency = { ...state.public.contingency, sae: { cards: [2, 2, 3, 3, 5, 5, 5, 5], left } };
      const secret = { ...state.secret, contingency: { ...state.secret.contingency, sae: order } };
      return plays({ ...state, public: { ...state.public, contingency }, secret }, QUIET, seed)["v47/event"]!;
    };
    const even = [1, 2, 3].map((seed) => worth([2, 2, 5, 5], [2, 2, 5, 5], seed));
    const turned = [1, 2, 3].map((seed) => worth([2, 2, 5, 5], [5, 5, 2, 2], seed));
    for (const w of [...even, ...turned]) expect(w).toBeCloseTo(even[0]!);
    const [never, always] = [worth([2, 2, 3, 3], [2, 2, 3, 3], 1), worth([5, 5, 5, 5], [5, 5, 5, 5], 1)];
    expect(always).toBeGreaterThan(never);
    expect(even[0]!).toBeCloseTo((never + always) / 2);
  });

  it("values what an event leaves in force: points on the plays to come, and what happens at the turn's end", () => {
    const state = saeToPlay(3, ["v62", "v77", PLAIN, SPARE]);
    const pub = { ...state.public, playsPerTurn: 3, playsMade: 1 };
    const scores = plays({ ...state, public: pub });
    expect(scores["v62/event"]!).toBeGreaterThan(scores[`${PLAIN}/event`]!);
    expect(scores["v77/event"]!).toBeGreaterThan(scores[`${PLAIN}/event`]!);
  });

  it("the look is off inside Hard's playouts: they go the same way with it set or not", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const state = saeToPlay(seed, ["v17", "v19", PLAIN, SPARE]);
      const run = (events: number) =>
        rollout(rules, state, "sae", play(PLAIN, "points"), { ...QUIET, events }, 2, seededRandom(seed));
      expect(run(1)).toEqual(run(0));
    }
  });
});
