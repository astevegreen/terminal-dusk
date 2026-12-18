// #1164's tiers replay: Medium played the rival's card for points with its event after, then intervened in a
// battleground at Escalation 4. The event's +1 that follows its rival's spend took Escalation to 6, a crisis charged to
// Medium whatever the rival did. Medium now sees the rest of the event (eventRest.ts) and takes a safe action.
import { legalAnswers, pendingFor, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { certainEventCrises, possibleEventCrises } from "./eventRest.ts";
import { CRISIS_ON_BOARD, mediumAnswer, scoredAnswers } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { firstWaiting } from "./test/playEasy.ts";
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
function menuBeforeEvent(escalation = 4): TestState {
  const found = firstWaiting(escalationRuleset, newMapGame(2), EASY_WEIGHTS, seededRandom(2), "playCardAs", "lio");
  const influence = found.public.influence!.map((e) => (e.country === "test-a1" ? { ...e, lio: 2 } : e));
  const start: TestState = {
    ...found,
    public: { ...found.public, escalation, influence },
    private: { ...found.private, lio: { ...found.private.lio, hand: ["y1", "x6"] } },
  };
  const played = lioAnswers(start, { kind: "playCardAs", card: "y1", as: "points" });
  return lioAnswers(played, { kind: "rivalEventOrder", event: "after" });
}

type Ending = { lio: number; sae: number };

/** The crises (LIO's, SAE's) at each way SAE can answer the rest of the event, every answer tried through the engine. */
function everyEnding(state: TestState, so: Ending = { lio: 0, sae: 0 }): Ending[] {
  const decision = pendingFor(state, "lio") === null ? pendingFor(state, "sae") : null;
  if (decision === null || !["chooseAction", "placeInfluence", "realign"].includes(decision.kind)) return [so];
  return legalAnswers(rules, state, "sae").flatMap((value) => {
    const next = applyTo(rules, state, { decisionId: decision.id, side: "sae", value });
    const of = (who: "lio" | "sae") =>
      next.events.filter((e) => e.kind === "escalationCrisis" && e.side === who).length;
    return everyEnding(next.state, { lio: so.lio + of("lio"), sae: so.sae + of("sae") });
  });
}

/** LIO's placements of its points, each at the first country the engine offers, until SAE is next. */
function placeAll(from: TestState): TestState {
  let state = from;
  while (pendingFor(state, "lio")?.kind === "placeInfluence")
    state = lioAnswers(state, legalAnswers(rules, state, "lio")[0]!);
  return state;
}

describe("the rest of a rival card's event after Medium's action (#1164)", () => {
  it("the engine agrees: after LIO intervenes in test-e1, every answer SAE gives in the event that spares SAE ends in LIO's crisis", () => {
    const menu = menuBeforeEvent();
    const intervene = legalAnswers(rules, menu, "lio").find((a) => isIntervene(a, "test-e1"))!;
    const after = lioAnswers(menu, intervene);
    expect(after.public.escalation).toBe(5);
    const endings = everyEnding(after);
    expect(endings.length).toBeGreaterThan(1);
    // Each way ends in LIO's crisis, except where SAE walks into a crisis of its own first.
    expect(endings.every((e) => e.lio === 1 || e.sae > 0)).toBe(true);
    expect(endings.some((e) => e.sae === 0)).toBe(true);
    expect(certainEventCrises(rules, after, "lio")).toBe(1);
  });

  it("counts no crisis when LIO places instead: SAE may still spend without raising Escalation to 6", () => {
    const menu = menuBeforeEvent();
    const place = legalAnswers(rules, menu, "lio").find((a) => a.kind === "chooseAction" && a.action === "place")!;
    const after = placeAll(lioAnswers(menu, place));
    expect(pendingFor(after, "sae")).not.toBeNull();
    expect(everyEnding(after)).toContainEqual({ lio: 0, sae: 0 });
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

  it("at Escalation 3, an intervention in a battleground lets SAE's spend in the event raise it to 5, so the event's +1 may be LIO's crisis: Medium takes a safe action", () => {
    const menu = menuBeforeEvent(3);
    const intervene = legalAnswers(rules, menu, "lio").find((a) => isIntervene(a, "test-e1"))!;
    const after = lioAnswers(menu, intervene);
    expect(after.public.escalation).toBe(4);
    // The engine agrees: SAE can answer the event so that LIO has a crisis and SAE none.
    expect(everyEnding(after)).toContainEqual({ lio: 1, sae: 0 });
    expect(certainEventCrises(rules, after, "lio")).toBe(0);
    expect(possibleEventCrises(rules, after, "lio")).toBe(1);
    const view = viewFor(menu, "lio");
    for (let seed = 1; seed <= 6; seed++) {
      const answer = mediumAnswer(rules, view, "lio", QUIET, seededRandom(seed));
      expect(answer?.kind).toBe("chooseAction");
      expect(isIntervene(answer, "test-e1")).toBe(false);
      // The crisis the rival may choose is priced on the board's scale: half of a sure one (CRISIS_ON_BOARD) at least.
      const scored = scoredAnswers(rules, view, "lio", QUIET, seededRandom(seed))!;
      const top = (pick: (a: AnswerValue) => boolean) =>
        Math.max(...scored.filter((s) => pick(s.answer)).map((s) => s.score));
      expect(top((a) => isIntervene(a, "test-e1"))).toBeLessThan(
        top((a) => a.kind === "chooseAction" && a.action === "place") - CRISIS_ON_BOARD / 2,
      );
    }
  });
});
