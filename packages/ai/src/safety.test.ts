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
    // x3 (neutral) is kept for the play, so nothing is forced; x2 alone would force one, which is charged as a crisis
    // ("a card answer that leaves a crisis it cannot avoid later this turn", below).
    expect(score(viewAt(3, ["x2", "x3"]), "x1", pick("x1"))).toBe(0);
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

  it("as SAE at 4, a pick that raises by 1 is charged a crisis: LIO's card resolves first and may raise to 5", () => {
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

  it("a pick only matched, not beaten, is charged only when the rival wins ties: the side behind goes first (#1256)", () => {
    const withScore = (n: number): PlayerView => {
      const view = saeView(4);
      return { ...view, public: { ...view.public, score: n } } as PlayerView;
    };
    expect(saeScore(withScore(2), "x25", pick("x25"))).toBeCloseTo(crisis * expectedCrisisCost(withScore(2), "sae"));
    expect(saeScore(withScore(-2), "x25", pick("x25"))).toBeGreaterThanOrEqual(0);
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

  // x7 is LIO's card and raises Escalation by 1, as x1 does.
  it("at Escalation 4, two of the rival's +1 cards with two plays left force one: the first takes it to 5", () => {
    expect(forced(4, 1, ["x1", "x7"])).toBe(true);
  });

  it("the same two cards with one play left are not forced: only one of them must be played", () => {
    expect(forced(4, 3, ["x1", "x7"])).toBe(false);
  });

  it("at Escalation 3 the same two cards are not forced: 3 + 1 + 1 stays below 6", () => {
    expect(forced(3, 1, ["x1", "x7"])).toBe(false);
  });

  it("a card of its own beside them is played for points, so only one rival card must go: not forced", () => {
    expect(forced(4, 1, ["x1", "x7", "x5"])).toBe(false);
  });

  it("at Escalation 5, a neutral card that lowers it, played for its event first, makes room for the rival's +1", () => {
    expect(forced(5, 1, ["x1", "x3"])).toBe(false);
  });
});

describe("a card answer that leaves a crisis it cannot avoid later this turn", () => {
  const crisis = -MEDIUM_WEIGHTS.crisis;
  /** LIO's view at `level`, holding `hand`, with two plays a turn and `playsMade` made. */
  const lioAt = (level: number, hand: string[], playsMade: number): PlayerView => {
    const view = viewAt(level, hand);
    return { ...view, public: { ...view.public, playsPerTurn: 2, playsMade } } as PlayerView;
  };

  // x1 is LIO's own +1 card; x2 is SAE's +2 card, whose event runs whenever LIO plays it.
  it("charges a crisis for its own +1 card played for its event when the rival's +2 card must follow", () => {
    const view = lioAt(3, ["x1", "x2"], 0);
    expect(score(view, "x1", play("x1", "event"))).toBeCloseTo(crisis * expectedCrisisCost(view, "lio"));
  });

  it("does not charge the same card played for its points: Escalation stays at 3 and the +2 card is safe", () => {
    expect(score(lioAt(3, ["x1", "x2"], 0), "x1", play("x1", "points"))).toBeGreaterThanOrEqual(0);
  });

  it("does not charge it when no play is left after this one", () => {
    expect(score(lioAt(3, ["x1", "x2"], 2), "x1", play("x1", "event"))).toBeGreaterThanOrEqual(0);
  });

  it("charges an opening pick of its own +1 card when the rival's +2 card is all it keeps for its play", () => {
    const view = lioAt(3, ["x1", "x2"], 0);
    expect(score(view, "x1", pick("x1"))).toBeCloseTo(crisis * expectedCrisisCost(view, "lio"));
  });

  it("charges an opening pick that keeps only two of the rival's +1 cards for its two plays at 4", () => {
    // SAE's view: x1 and x7 are LIO's +1 cards; x5 and x11 are SAE's own cards with no event. Its plays are 1 and 3.
    // `open`: whether SAE keeps its influence in test-e1, the one battleground LIO may intervene in at 4 (Escalation 4
    // closes test-c and test-f, where SAE's other battlegrounds are).
    const saeAt = (hand: string[], open = true): PlayerView => {
      const base = viewFor(newMapGame(2), "sae");
      const influence = base.public.influence!.map((e) => (!open && e.country === "test-e1" ? { ...e, sae: 0 } : e));
      return {
        ...base,
        public: { ...base.public, escalation: 4, playsPerTurn: 2, playsMade: 0, influence },
        mine: { ...base.mine!, hand },
      } as PlayerView;
    };
    const saeScore = (view: PlayerView) =>
      safetyScore(escalationRuleset, view, "sae", card("x5"), pick("x5"), MEDIUM_WEIGHTS);
    const tight = saeAt(["x5", "x1", "x7"]);
    expect(saeScore(tight)).toBeCloseTo(crisis * expectedCrisisCost(tight, "sae"));
    // With x11 kept back as well, one play goes to its own card and only one rival card must be played: safe when
    // LIO's opening card cannot intervene in a battleground first.
    expect(saeScore(saeAt(["x5", "x1", "x7", "x11"], false))).toBeGreaterThanOrEqual(0);
    // When it can, it takes Escalation to 5 before the plays, and that one rival card makes the crisis (#958's follow-up).
    const raised = saeAt(["x5", "x1", "x7", "x11"]);
    expect(saeScore(raised)).toBeCloseTo(crisis * expectedCrisisCost(raised, "sae"));
  });
});
