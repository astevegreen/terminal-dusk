// Medium's lead card (#1132; audit finding A2): a lead card is played for its event only (docs/design/core-loop.md,
// "Lead cards are events only"), so Medium scores it by what that event does to the board, not by its action points.
// Leading the rival's card hands the rival its event; that costs Medium when the event helps the rival, and nothing
// when the event is harmless, so a harmless one may still be led (it gets the card out of the hand).
import { TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, Ruleset, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hardAnswer } from "./hard.ts";
import { mediumAnswer, scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { testMap } from "./test/mapGames.ts";
import { applyTo, dealGame, ninetyCards } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

/**
 * Card i (ops i % 5, affiliation lio, sae, neutral in turn): every sixth card, from the first, is LIO's and gives LIO
 * 3 points to spend; every other card has no event at all.
 */
const rules: Ruleset = ninetyCards("ai-lead-test", "l", (i): Step[] =>
  i % 6 === 0 ? [{ op: "spendPoints", side: "lio", amount: 3 }] : [],
);
const card = (id: CardId) => rules.cards.find((c) => c.id === id)!;

/** LIO's card, 4 ops, whose event gives LIO 3 points: harmful for SAE to lead. */
const HARMFUL_RIVAL = "l25";
/** LIO's card, 4 ops, with no event: harmless for SAE to lead. */
const HARMLESS_RIVAL = "l10";
/** SAE's own card, 1 op, with no event. */
const OWN = "l2";
/**
 * LIO's card, 1 op, whose event gives LIO 3 points: a third card, so SAE holds more cards than its one play this turn
 * and can keep a rival's card past the turn.
 */
const SPARE = "l7";

/** A test-map game of `rules` at turn 1's lead cards, with SAE holding just `hand` (taken out of everywhere else). */
function saeHolding(seed: number, hand: CardId[]): TestState {
  const start = dealGame(rules, "ai-lead", seed, 4, { firstEra: TEST_MAP_SCENARIO.firstEra!, map: testMap() });
  const others = (ids: readonly CardId[]) => ids.filter((id) => !hand.includes(id));
  return {
    ...start,
    private: {
      lio: { ...start.private.lio, hand: others(start.private.lio.hand) },
      sae: { ...start.private.sae, hand },
    },
    secret: { ...start.secret, deck: others(start.secret.deck) },
  };
}

const lead = (id: CardId): AnswerValue => ({ kind: "chooseCard", card: id });

describe("Medium's lead card (#1132)", () => {
  it("the cards are what the tests say: both rival cards are LIO's with 4 ops, the own card SAE's, the spare LIO's", () => {
    expect([card(HARMFUL_RIVAL), card(HARMLESS_RIVAL)].map((c) => [c.affiliation, c.ops])).toEqual([
      ["lio", 4],
      ["lio", 4],
    ]);
    expect(card(HARMFUL_RIVAL).effect).toHaveLength(1);
    expect(card(HARMLESS_RIVAL).effect).toEqual([]);
    expect([card(OWN).affiliation, card(OWN).ops, card(OWN).effect]).toEqual(["sae", 1, []]);
    expect([card(SPARE).affiliation, card(SPARE).ops, card(SPARE).effect]).toEqual([
      "lio",
      1,
      card(HARMFUL_RIVAL).effect,
    ]);
  });

  it("leads its own card, not the rival's higher-ops card whose event gives the rival points", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const view = viewFor(saeHolding(seed, [HARMFUL_RIVAL, OWN, SPARE]), "sae");
      expect(view.public.pending.find((d) => d.side === "sae")?.kind).toBe("chooseCard");
      expect(mediumAnswer(rules, view, "sae", MEDIUM_WEIGHTS, seededRandom(seed))).toEqual(lead(OWN));
    }
  });

  it("leads its own card too when the rival has already picked its lead card in secret", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const start = saeHolding(seed, [HARMFUL_RIVAL, OWN, SPARE]);
      const lio = start.public.pending.find((d) => d.side === "lio")!;
      const value = legalAnswers(rules, start, "lio")[0]!;
      const picked = applyTo(rules, start, { decisionId: lio.id, side: "lio", value }).state;
      const view = viewFor(picked, "sae");
      expect(view.public.pending.map((d) => [d.side, d.kind])).toEqual([["sae", "chooseCard"]]);
      expect(mediumAnswer(rules, view, "sae", MEDIUM_WEIGHTS, seededRandom(seed))).toEqual(lead(OWN));
    }
  });

  it("scores the harmful rival lead well below its own card, by more than the noise", () => {
    const view = viewFor(saeHolding(3, [HARMFUL_RIVAL, OWN, SPARE]), "sae");
    const scored = scoredAnswers(rules, view, "sae", MEDIUM_WEIGHTS, seededRandom(3))!;
    const score = (id: CardId) => scored.find((s) => s.answer.kind === "chooseCard" && s.answer.card === id)!.score;
    expect(score(OWN) - score(HARMFUL_RIVAL)).toBeGreaterThan(MEDIUM_WEIGHTS.noise);
  });

  it("may still lead the rival's card when its event is harmless: no penalty beyond the noise, and it is led sometimes", () => {
    let ledRival = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const view = viewFor(saeHolding(seed, [HARMLESS_RIVAL, OWN, SPARE]), "sae");
      const scored = scoredAnswers(rules, view, "sae", MEDIUM_WEIGHTS, seededRandom(seed))!;
      const score = (id: CardId) => scored.find((s) => s.answer.kind === "chooseCard" && s.answer.card === id)!.score;
      expect(Math.abs(score(OWN) - score(HARMLESS_RIVAL))).toBeLessThanOrEqual(MEDIUM_WEIGHTS.noise);
      const answer = mediumAnswer(rules, view, "sae", MEDIUM_WEIGHTS, seededRandom(seed));
      if (answer?.kind === "chooseCard" && answer.card === HARMLESS_RIVAL) ledRival++;
    }
    expect(ledRival).toBeGreaterThan(0);
  });

  it("keeps the points score when every card it keeps must be played this turn: the rival's event runs either way", () => {
    // Two cards and one play: the card not led is played this turn, and a rival's card runs its event however it is
    // played, so leading it hands the rival nothing extra.
    const view = viewFor(saeHolding(3, [HARMFUL_RIVAL, OWN]), "sae");
    expect([view.mine?.hand.length, view.public.playsPerTurn]).toEqual([2, 1]);
    const scored = scoredAnswers(rules, view, "sae", MEDIUM_WEIGHTS, seededRandom(3))!;
    const score = (id: CardId) => scored.find((s) => s.answer.kind === "chooseCard" && s.answer.card === id)!.score;
    expect(score(HARMFUL_RIVAL) - score(OWN)).toBeGreaterThan(MEDIUM_WEIGHTS.noise);
  });

  it("ranks Hard's candidates the same way (own card above the harmful rival card), and Hard leads its own card", () => {
    expect(HARD_WEIGHTS.lead).toBe(MEDIUM_WEIGHTS.lead);
    const ranked = scoredAnswers(
      rules,
      viewFor(saeHolding(3, [HARMFUL_RIVAL, OWN, SPARE]), "sae"),
      "sae",
      HARD_WEIGHTS,
      seededRandom(3),
    )!;
    const hardScore = (id: CardId) => ranked.find((s) => s.answer.kind === "chooseCard" && s.answer.card === id)!.score;
    expect(hardScore(OWN)).toBeGreaterThan(hardScore(HARMFUL_RIVAL));
    for (let seed = 1; seed <= 5; seed++) {
      const view = viewFor(saeHolding(seed, [HARMFUL_RIVAL, OWN, SPARE]), "sae");
      expect(hardAnswer(rules, view, "sae", HARD_WEIGHTS, seededRandom(seed))).toEqual(lead(OWN));
    }
  });
});
