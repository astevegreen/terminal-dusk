// #1164's tiers replay: Medium played the rival's card for points with its event after, then intervened in a
// battleground at Escalation 4. The event's +1 that follows its rival's spend took Escalation to 6, a crisis charged to
// Medium whatever the rival did. Medium now sees the rest of the event (eventRest.ts) and takes a safe action.
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { certainEventCrises } from "./eventRest.ts";
import { mediumAnswer, scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { applyTo } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

// y1 is SAE's card: SAE spends 2 points, then the event raises Escalation by 1.
const y1: CardDef = {
  id: "y1",
  era: "test",
  ops: 2,
  affiliation: "sae",
  effect: [
    { op: "spendPoints", side: "sae", amount: 2 },
    { op: "escalate", by: 1 },
  ],
};
const rules: Ruleset = { ...escalationRuleset, cards: [...escalationRuleset.cards, y1] };
const QUIET = { ...MEDIUM_WEIGHTS, noise: 0 };
const isIntervene = (a: AnswerValue | null, country: string): boolean =>
  a?.kind === "chooseAction" && a.action === "intervene" && a.country === country;

const lioAnswers = (from: TestState, value: AnswerValue): TestState =>
  applyTo(rules, from, { decisionId: from.public.pending.find((d) => d.side === "lio")!.id, side: "lio", value }).state;

/**
 * LIO's action menu at Escalation 4 after playing SAE's y1 for its points with the event after: the event's spend for
 * SAE and its +1 are still to come. SAE holds test-e1, an open battleground LIO may intervene in (Escalation 4 closes test-c and test-f).
 */
function menuBeforeEvent(): TestState {
  let state: TestState | null = null;
  playEasy(escalationRuleset, newMapGame(2), EASY_WEIGHTS, seededRandom(2), {
    applied: (before) => {
      if (state === null && before.public.pending.some((d) => d.kind === "playCardAs" && d.side === "lio"))
        state = before;
    },
  });
  const found = state as TestState | null;
  if (found === null) throw new Error("no LIO play in the game");
  const influence = found.public.influence!.map((e) => (e.country === "test-a1" ? { ...e, lio: 2 } : e));
  const start: TestState = {
    ...found,
    public: { ...found.public, escalation: 4, influence },
    private: { ...found.private, lio: { ...found.private.lio, hand: ["y1", "x6"] } },
  };
  const played = lioAnswers(start, { kind: "playCardAs", card: "y1", as: "points" });
  return lioAnswers(played, { kind: "rivalEventOrder", event: "after" });
}

describe("the rest of a rival card's event after Medium's action (#1164)", () => {
  it("the engine agrees: after LIO intervenes in test-e1, every answer SAE gives in the event ends in LIO's crisis", () => {
    const menu = menuBeforeEvent();
    const intervene = legalAnswers(rules, menu, "lio").find((a) => isIntervene(a, "test-e1"))!;
    const after = lioAnswers(menu, intervene);
    expect(after.public.escalation).toBe(5);
    expect(certainEventCrises(rules, after, "lio")).toBe(1);
  });

  it("counts no crisis when LIO places instead: SAE may still spend without raising Escalation to 6", () => {
    const menu = menuBeforeEvent();
    const place = legalAnswers(rules, menu, "lio").find((a) => a.kind === "chooseAction" && a.action === "place")!;
    const after = lioAnswers(menu, place);
    expect(certainEventCrises(rules, after, "lio")).toBe(0);
  });

  it("Medium no longer intervenes in a battleground there, whatever its guess; it takes a safe action", () => {
    const view = viewFor(menuBeforeEvent(), "lio");
    for (let seed = 1; seed <= 12; seed++) {
      const answer = mediumAnswer(rules, view, "lio", QUIET, seededRandom(seed));
      expect(answer?.kind).toBe("chooseAction");
      expect(isIntervene(answer, "test-e1")).toBe(false);
      const scored = scoredAnswers(rules, view, "lio", QUIET, seededRandom(seed))!;
      const top = (pick: (a: AnswerValue) => boolean) =>
        Math.max(...scored.filter((s) => pick(s.answer)).map((s) => s.score));
      expect(top((a) => isIntervene(a, "test-e1"))).toBeLessThan(
        top((a) => a.kind === "chooseAction" && a.action === "place"),
      );
    }
  });
});
