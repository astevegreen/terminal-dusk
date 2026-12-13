// #1164's tiers replay: at an opening pick at Escalation 4, Medium held its own +1 card and the rival's +1 card. Its own
// card's event (to 5) left only the rival's card, whose event always runs: a crisis whatever the rival did. The
// rival's card (to 5) left its own card to play for points: a crisis only if the rival's opening raised Escalation
// first. Both were charged the same, so the board picked the sure crisis. Now a sure one costs more (certainCrisis).
import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, PlayerView, Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { certainCrisis, safetyScore } from "./safety.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

// o1 is SAE's own card and r1 is LIO's; each prints 1 op and raises Escalation by 1.
const raise = (id: string, affiliation: "lio" | "sae"): CardDef => ({
  id,
  era: "test",
  ops: 1,
  affiliation,
  effect: [{ op: "escalate", by: 1 }],
});
const o1 = raise("o1", "sae");
const r1 = raise("r1", "lio");
const rules: Ruleset = { ...escalationRuleset, cards: [...escalationRuleset.cards, o1, r1] };
const QUIET = { ...MEDIUM_WEIGHTS, noise: 0 };
const pick = (card: string): AnswerValue => ({ kind: "chooseCard", card });

/**
 * SAE's view at its first opening pick of an Easy game, set to Escalation 4 with one play a side and the hand
 * [o1, r1]. LIO keeps a battleground to intervene in (test-e1), so its opening may raise Escalation first.
 */
function openingAt4(): PlayerView {
  let found: TestState | null = null;
  playEasy(escalationRuleset, newMapGame(2), EASY_WEIGHTS, seededRandom(2), {
    applied: (before) => {
      if (found === null && before.public.pending.some((d) => d.kind === "chooseCard" && d.side === "sae"))
        found = before;
    },
  });
  if (found === null) throw new Error("no SAE opening pick in the game");
  const view = viewFor(found, "sae");
  return {
    ...view,
    public: { ...view.public, escalation: 4, playsPerTurn: 1, playsMade: 0 },
    mine: { ...view.mine!, hand: ["o1", "r1"] },
  } as PlayerView;
}

describe("a crisis an opening pick brings whatever the rival does costs more than one the rival's raise could bring (#1164)", () => {
  it("both picks are charged a crisis, but only its own card's is certain", () => {
    const view = openingAt4();
    for (const card of [o1, r1]) expect(safetyScore(rules, view, "sae", card, pick(card.id), QUIET)).toBeLessThan(0);
    expect(certainCrisis(rules, view, "sae", o1, pick("o1"))).toBe(true);
    expect(certainCrisis(rules, view, "sae", r1, pick("r1"))).toBe(false);
  });

  it("an event that reaches 6 from the board as it is, is certain", () => {
    const view = openingAt4();
    const at5 = { ...view, public: { ...view.public, escalation: 5 } } as PlayerView;
    expect(certainCrisis(rules, at5, "sae", r1, pick("r1"))).toBe(true);
  });

  it("Medium picks the rival's card, whatever its guess", () => {
    const view = openingAt4();
    for (let seed = 1; seed <= 8; seed++) {
      const scored = scoredAnswers(rules, view, "sae", QUIET, seededRandom(seed))!;
      const of = (card: string) => scored.find((s) => s.answer.kind === "chooseCard" && s.answer.card === card)!.score;
      expect(of("r1")).toBeGreaterThan(of("o1"));
    }
  });
});
