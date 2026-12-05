import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { crisisShare, expectedCrisisCost, forcedCrisis, safetyScore } from "./safety.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

// escalationRuleset: card x(i+1) is LIO's when i % 3 = 0, SAE's when 1, neutral when 2; by i % 6 it raises Escalation
// by 1 (x1, LIO's), by 2 (x2, SAE's), lowers it by 1 (x3, neutral) or does nothing (x5 SAE's, x6 neutral).
const card = (id: string) => escalationRuleset.cards.find((c) => c.id === id)!;
const pick = (id: string): AnswerValue => ({ kind: "chooseCard", card: id });
const play = (id: string, as: "event" | "points"): AnswerValue => ({ kind: "playCardAs", card: id, as }) as AnswerValue;

/** LIO's view of a map game with Escalation at `level` and `hand` as its hand. */
function viewAt(level: number | undefined, hand: string[] = []): PlayerView {
  const view = viewFor(newMapGame(2), "lio");
  return {
    ...view,
    public: { ...view.public, escalation: level },
    mine: view.mine === undefined ? view.mine : { ...view.mine, hand },
  } as PlayerView;
}

/** `view` with the numbers left in LIO's Contingency deck replaced. */
function withDeck(view: PlayerView, left: number[]): PlayerView {
  const contingency = { ...view.public.contingency, lio: { ...view.public.contingency.lio, left } };
  return { ...view, public: { ...view.public, contingency } };
}

const score = (view: PlayerView, id: string, answer: AnswerValue) =>
  safetyScore(escalationRuleset, view, "lio", card(id), answer, MEDIUM_WEIGHTS);

describe("expectedCrisisCost", () => {
  it("is the mean of the numbers left in the side's Contingency deck", () => {
    expect(expectedCrisisCost(withDeck(viewAt(2), [2, 4]), "lio")).toBe(3);
  });

  it("is 3.5 when the deck has nothing left", () => {
    expect(expectedCrisisCost(withDeck(viewAt(2), []), "lio")).toBe(3.5);
  });
});

describe("crisisShare", () => {
  it("is 0 when no unseen card can reach 6 from the level", () => {
    expect(crisisShare(escalationRuleset, viewAt(0), "lio", 0)).toBe(0);
  });

  it("is 0 below the level where a card could reach 6, and a share of 0 to 1 at it", () => {
    const view = viewAt(3);
    const low = crisisShare(escalationRuleset, view, "lio", 3);
    const high = crisisShare(escalationRuleset, view, "lio", 4);
    expect(low).toBe(0);
    expect(high).toBeGreaterThan(0);
    expect(high).toBeLessThanOrEqual(1);
  });
});

describe("safetyScore", () => {
  const crisis = -MEDIUM_WEIGHTS.crisis;

  it("charges a crisis for an opening pick that raises Escalation to 6", () => {
    const view = viewAt(5);
    expect(score(view, "x1", pick("x1"))).toBeCloseTo(crisis * expectedCrisisCost(view, "lio"));
  });

  it("charges a crisis for a played event and for a rival's card played for points, but not for own points", () => {
    const view = viewAt(4);
    const cost = crisis * expectedCrisisCost(view, "lio");
    expect(score(view, "x2", play("x2", "event"))).toBeCloseTo(cost);
    expect(score(view, "x2", play("x2", "points"))).toBeCloseTo(cost);
    expect(score(view, "x1", play("x1", "points"))).toBe(0);
  });

  it("does not charge a card that lowers Escalation or leaves it alone", () => {
    const view = viewAt(5);
    expect(score(view, "x3", pick("x3"))).toBe(0);
    expect(score(view, "x6", pick("x6"))).toBe(0);
  });

  it("is 0 on a game with no Escalation", () => {
    expect(score(viewAt(undefined), "x1", pick("x1"))).toBe(0);
  });

  it("rewards leaving Escalation where a rival's unseen card could cause a crisis for the rival", () => {
    const bonus = score(viewAt(3), "x1", pick("x1"));
    expect(bonus).toBeGreaterThan(0);
    expect(bonus).toBeLessThanOrEqual(MEDIUM_WEIGHTS.trap);
  });

  it("gives that reward up when one of its own other cards would then cause a crisis", () => {
    expect(score(viewAt(3, ["x2"]), "x1", pick("x1"))).toBe(0);
  });
});

describe("an opening pick when the rival's opening card may intervene first (#910)", () => {
  const crisis = -MEDIUM_WEIGHTS.crisis;
  // x1 prints 0 ops and raises Escalation by 1; x25 prints 4 ops (the most any card prints) and raises it by 1.
  const saeView = (level: number): PlayerView => {
    const view = viewFor(newMapGame(2), "sae");
    return { ...view, public: { ...view.public, escalation: level } } as PlayerView;
  };
  const saeScore = (view: PlayerView, id: string, answer: AnswerValue) =>
    safetyScore(escalationRuleset, view, "sae", card(id), answer, MEDIUM_WEIGHTS);

  it("as SAE at 4, a pick that raises by 1 is charged a crisis: LIO's card resolves first on a tie and may raise to 5", () => {
    const view = saeView(4);
    expect(saeScore(view, "x1", pick("x1"))).toBeCloseTo(crisis * expectedCrisisCost(view, "sae"));
  });

  it("as SAE at 3, the same pick is not charged: 3 + 1 + 1 stays below 6", () => {
    expect(saeScore(saeView(3), "x1", pick("x1"))).toBeGreaterThanOrEqual(0);
  });

  it("as LIO, a pick that no rival card can out-op resolves first, so at 4 it is not charged", () => {
    expect(card("x25").ops).toBe(4);
    expect(score(viewAt(4), "x25", pick("x25"))).toBeGreaterThanOrEqual(0);
    expect(score(viewAt(4), "x1", pick("x1"))).toBeCloseTo(crisis * expectedCrisisCost(viewAt(4), "lio"));
  });

  it("playing the same card as an event at 4 is not charged: Medium sees the board when it plays", () => {
    expect(saeScore(saeView(4), "x1", play("x1", "event"))).toBeGreaterThanOrEqual(0);
  });
});

describe("forcedCrisis: a hand that must cause a crisis this turn (#910)", () => {
  // x1 is LIO's card and raises Escalation by 1; x3 is neutral and lowers it. SAE plays at odd play counts.
  const pubAt = (level: number, playsMade: number) => {
    const pub = viewAt(level).public;
    return { ...pub, playsPerTurn: 2, playsMade };
  };
  const forced = (level: number, playsMade: number, hand: string[], side: "lio" | "sae" = "sae") =>
    forcedCrisis(escalationRuleset, pubAt(level, playsMade), hand, side);

  it("at Escalation 5, with only the rival's raising card in hand and one play left, the crisis is forced", () => {
    expect(forced(5, 3, ["x1"])).toBe(true);
  });

  it("the same card as its own is not forced: it can go for points, and its event never runs", () => {
    expect(forced(5, 2, ["x1"], "lio")).toBe(false);
  });

  it("with no play left this turn, nothing is forced", () => {
    expect(forced(5, 4, ["x1"])).toBe(false);
  });

  it("a safe card beside it, with one play left, is not forced", () => {
    expect(forced(5, 3, ["x1", "x3"])).toBe(false);
  });

  it("at Escalation 4 the rival's +1 card is safe, so nothing is forced", () => {
    expect(forced(4, 3, ["x1"])).toBe(false);
  });
});
