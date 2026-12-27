// #1140: the owner's Credibility changes (12 Dec 2026, #1105; docs/design/map-and-points.md, "Escalation":
// Credibility). A side with no legal intervention target at any of its answers that turn owes nothing; the
// requirement is read at the highest Escalation the turn reached; a turn the game played for a side after the opening
// is excused. Each rule has a test that the old count still holds where it does not apply. Made-up numbers on the test
// map (test/map.ts): 3 owed below Escalation 3, 1 from 3, 0 from 5; a gap moves the track 2. A map game starts at
// Escalation 2, and the test map has alpha (LIO 2), charlie (LIO 1, SAE 1, a battleground) and echo (SAE 3).
import { describe, expect, it } from "vitest";
import { legalAnswers, pendingFor } from "./index.ts";
import type { Answer, GameEvent, GameState, Ruleset, SetupMap, Side, Step } from "./index.ts";
import { applied, playAnswers, sideCard, startGame, withCards } from "./test/game.ts";
import { credMap } from "./test/credibility.ts";
import { mapSetup } from "./test/map.ts";

const escalate = (by: number): Step => ({ op: "escalate", by });

/** l2 and s2, the turn-1 plays, with `lio` and `sae` as their events (none by default). */
const rulesWith = (lio: Step[] = [], sae: Step[] = []): Ruleset =>
  withCards(sideCard("l2", 3, lio), sideCard("s2", 3, sae));

/** A game at LIO's first play of turn 1, both opening picks made. */
const atFirstPlay = (rules: Ruleset, map: SetupMap = credMap()): GameState =>
  playAnswers(startGame(2, 1, rules, mapSetup(map, 2, 1)), 2, rules);

/** `side` plays its turn-1 card for its event, the host answering for it when `standIn`. */
function eventPlay(state: GameState, side: Side, rules: Ruleset, standIn = false) {
  const d = pendingFor(state, side);
  if (d?.kind !== "playCardAs") throw new Error(`no play pending for ${side}`);
  const value = { kind: "playCardAs", card: side === "lio" ? "l2" : "s2", as: "event" } as const;
  return applied(state, { decisionId: d.id, side, value, ...(standIn ? { standIn: true as const } : {}) }, rules);
}

/** Both sides play their turn-1 card for its event; the events of SAE's play, which ends the turn. */
function bothEvents(state: GameState, rules: Ruleset, saeStandIn = false) {
  return eventPlay(eventPlay(state, "lio", rules).state, "sae", rules, saeStandIn);
}

const gapsIn = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.kind === "credibilityGap" ? [{ side: e.side, spent: e.spent, required: e.required }] : []));

describe("1. a side with no legal intervention target all turn owes nothing", () => {
  // SAE has no influence anywhere, so LIO can intervene nowhere; SAE can intervene in alpha.
  const noSae = credMap({ startingInfluence: [{ country: "alpha", lio: 2, sae: 0 }] });

  it("LIO, with no target at any of its answers, has no gap; SAE, which had one, still has its gap", () => {
    const rules = rulesWith();
    const { state, events } = bothEvents(atFirstPlay(rules, noSae), rules);
    expect(gapsIn(events)).toEqual([{ side: "sae", spent: 0, required: 3 }]);
    expect(state.public.score).toBe(-2);
  });

  it("a side that had a target at one of its answers, though not at the others, is still charged", () => {
    const rules = rulesWith();
    const start = atFirstPlay(rules, noSae);
    // A target appears before LIO's play: SAE now has 1 in bravo.
    const influence = [
      ...start.public.influence!.filter((e) => e.country !== "bravo"),
      { country: "bravo", lio: 0, sae: 1 },
    ];
    const withTarget = { ...start, public: { ...start.public, influence } };
    const { events } = bothEvents(withTarget, rules);
    expect(gapsIn(events)).toEqual([
      { side: "lio", spent: 0, required: 3 },
      { side: "sae", spent: 0, required: 3 },
    ]);
  });

  it("the record starts again each turn: a target last turn does not carry over", () => {
    const rules = rulesWith();
    const { state } = bothEvents(atFirstPlay(rules, noSae), rules);
    expect(state.public.credibilityTurn).toEqual({ highest: 1, answered: [], target: [], excused: [] });
  });
});

describe("a target open only where the tutorial's coach left no intervention to choose (27 Dec 2026 playtest)", () => {
  /** LIO's then SAE's event play, LIO's answer marked `coached` or not. */
  const lioCoached = (state: GameState, rules: Ruleset, coached: boolean) => {
    const d = pendingFor(state, "lio")!;
    const value = { kind: "playCardAs", card: "l2", as: "event" } as const;
    const answer: Answer = { decisionId: d.id, side: "lio", value, ...(coached ? { coached: true as const } : {}) };
    return eventPlay(applied(state, answer, rules).state, "sae", rules);
  };
  /** At LIO's play with SAE's influence open to it, and no target noted at the opening picks before it. */
  const fresh = (rules: Ruleset): GameState => {
    const start = atFirstPlay(rules);
    return {
      ...start,
      public: { ...start.public, credibilityTurn: { ...start.public.credibilityTurn!, answered: [], target: [] } },
    };
  };

  it("is no chance passed up: LIO is excused with reason noTarget and the track moves only for SAE's gap", () => {
    const rules = rulesWith();
    const { state, events } = lioCoached(fresh(rules), rules, true);
    expect(gapsIn(events)).toEqual([{ side: "sae", spent: 0, required: 3 }]);
    expect(events).toContainEqual(
      expect.objectContaining({ kind: "credibilityExcused", side: "lio", reason: "noTarget" }),
    );
    expect(state.public.score).toBe(-2);
  });

  it("the same answer without the mark is charged as usual", () => {
    const rules = rulesWith();
    expect(gapsIn(lioCoached(fresh(rules), rules, false).events).map((g) => g.side)).toEqual(["lio", "sae"]);
  });

  it("one answer without the mark is enough: a coached answer after it takes nothing back", () => {
    // The opening picks, made with countries open and no mark, already noted LIO's target.
    const rules = rulesWith();
    const start = atFirstPlay(rules);
    expect(start.public.credibilityTurn?.target).toContain("lio");
    expect(gapsIn(lioCoached(start, rules, true).events).map((g) => g.side)).toEqual(["lio", "sae"]);
  });

  it("excuses only that turn: the next turn's record starts empty", () => {
    const rules = rulesWith();
    const { state } = lioCoached(fresh(rules), rules, true);
    expect(state.public.credibilityTurn).toEqual({ highest: 1, answered: [], target: [], excused: [] });
  });
});

describe("2. the requirement is read at the highest Escalation the turn reached", () => {
  it("a turn that reached 5 and was brought back to 3 by a card owes nothing", () => {
    // LIO's event raises Escalation 2 to 5; SAE's lowers it to 3, where 1 would be owed.
    const rules = rulesWith([escalate(3)], [escalate(-2)]);
    const { state, events } = bothEvents(atFirstPlay(rules), rules);
    expect(gapsIn(events)).toEqual([]);
    expect(state.public.score).toBe(0);
  });

  it("after a crisis drops Escalation from 6 to 3, the side that held back owes nothing", () => {
    // LIO's event raises Escalation 2 to 6: LIO's crisis, then Escalation drops to 3.
    const rules = rulesWith([escalate(4)]);
    const lio = eventPlay(atFirstPlay(rules), "lio", rules);
    expect(lio.events.some((e) => e.kind === "escalationCrisis")).toBe(true);
    expect(lio.state.public.escalation).toBe(3);
    expect(gapsIn(eventPlay(lio.state, "sae", rules).events)).toEqual([]);
  });

  it("a turn that rose to 4 and fell back to 2 is counted at 4: 1 owed, not 3", () => {
    const rules = rulesWith([escalate(2)], [escalate(-2)]);
    const { events } = bothEvents(atFirstPlay(rules), rules);
    expect(gapsIn(events)).toEqual([
      { side: "lio", spent: 0, required: 1 },
      { side: "sae", spent: 0, required: 1 },
    ]);
  });

  it("a turn that only fell is counted at the level it started from, as before", () => {
    // Escalation 2 falls to 1; the turn's highest is still 2, where 3 is owed.
    const rules = rulesWith([escalate(-1)]);
    const { events } = bothEvents(atFirstPlay(rules), rules);
    expect(gapsIn(events)).toEqual([
      { side: "lio", spent: 0, required: 3 },
      { side: "sae", spent: 0, required: 3 },
    ]);
  });

  it("the next turn's highest starts where Escalation stands after its end-of-turn fall", () => {
    const rules = rulesWith([escalate(3)], [escalate(-2)]);
    const { state } = bothEvents(atFirstPlay(rules), rules);
    expect(state.public.escalation).toBe(2);
    expect(state.public.credibilityTurn?.highest).toBe(2);
  });
});

describe("4. a turn the game played for a side is excused", () => {
  it("SAE, whose play the host made after the opening, has no gap; LIO, which played itself, has its gap", () => {
    const rules = rulesWith();
    const { state, events } = bothEvents(atFirstPlay(rules), rules, true);
    expect(gapsIn(events)).toEqual([{ side: "lio", spent: 0, required: 3 }]);
    expect(state.public.score).toBe(2);
  });

  it("without the host's mark the same answer is counted as before", () => {
    const rules = rulesWith();
    expect(gapsIn(bothEvents(atFirstPlay(rules), rules).events).map((g) => g.side)).toEqual(["lio", "sae"]);
  });
});

describe("3 and 4. a stand-in during the opening does not excuse turn 1", () => {
  const OPENING_MAP = credMap({
    opening: { influence: 2, countries: { lio: ["alpha", "bravo"], sae: ["delta", "echo"] } },
  });

  it("SAE, played for through the bid and its placements, is counted for turn 1 as it plays it itself", () => {
    const rules = rulesWith();
    let state = startGame(2, 1, rules, mapSetup(OPENING_MAP, 2, 1));
    // The opening: LIO's answers the first legal one, SAE's the last (so the bid is never a tie), made by the host.
    for (let i = 0; i < 20 && state.public.opening !== undefined; i++) {
      const d = state.public.pending[0]!;
      const legal = legalAnswers(rules, state, d.side);
      const value = legal[d.side === "lio" ? 0 : legal.length - 1]!;
      const answer: Answer = {
        decisionId: d.id,
        side: d.side,
        value,
        ...(d.side === "sae" ? { standIn: true as const } : {}),
      };
      state = applied(state, answer, rules).state;
    }
    expect(state.public.opening).toBeUndefined();
    expect(state.public.credibilityTurn?.excused).toEqual([]);
    const { events } = bothEvents(playAnswers(state, 2, rules), rules);
    expect(gapsIn(events).map((g) => g.side)).toEqual(["lio", "sae"]);
  });
});

describe("a game saved before the record existed", () => {
  it("is counted as before for that turn (Escalation now, nobody excused), and has the record from the next turn", () => {
    const rules = rulesWith([escalate(3)], [escalate(-2)]);
    const start = atFirstPlay(rules);
    const old = { ...start, public: { ...start.public } };
    delete old.public.credibilityTurn;
    const { state, events } = bothEvents(old, rules, true);
    // Escalation ends at 3, where 1 is owed; SAE's stand-in play is not excused without the record.
    expect(gapsIn(events)).toEqual([
      { side: "lio", spent: 0, required: 1 },
      { side: "sae", spent: 0, required: 1 },
    ]);
    expect(state.public.credibilityTurn).toEqual({ highest: 2, answered: [], target: [], excused: [] });
  });
});

const excusedIn = (events: readonly GameEvent[]) =>
  events.flatMap((e) =>
    e.kind === "credibilityExcused" ? [{ side: e.side, reason: e.reason, spent: e.spent, required: e.required }] : [],
  );

describe("a side excused while short has a credibilityExcused event at the turn's end (the log says why)", () => {
  it("a side with no target all turn: reason noTarget", () => {
    const noSae = credMap({ startingInfluence: [{ country: "alpha", lio: 2, sae: 0 }] });
    const rules = rulesWith();
    const { events } = bothEvents(atFirstPlay(rules, noSae), rules);
    expect(excusedIn(events)).toEqual([{ side: "lio", reason: "noTarget", spent: 0, required: 3 }]);
  });

  it("a side the game played for after the opening: reason standIn", () => {
    const rules = rulesWith();
    const { events } = bothEvents(atFirstPlay(rules), rules, true);
    expect(excusedIn(events)).toEqual([{ side: "sae", reason: "standIn", spent: 0, required: 3 }]);
  });

  it("no event for a side that owed nothing, nor for one that was charged", () => {
    const rules = rulesWith([escalate(3)], [escalate(-2)]);
    expect(excusedIn(bothEvents(atFirstPlay(rules), rules).events)).toEqual([]);
    const plain = rulesWith();
    expect(excusedIn(bothEvents(atFirstPlay(plain), plain).events)).toEqual([]);
  });
});

describe("the excused line comes before the gaps, so the gaps stay next to the track's move", () => {
  it("SAE excused, LIO charged: credibilityExcused, then credibilityGap, then scoreChanged", () => {
    const rules = rulesWith();
    const { events } = bothEvents(atFirstPlay(rules), rules, true);
    const kinds = events
      .map((e) => e.kind)
      .filter((k) => k === "credibilityExcused" || k === "credibilityGap" || k === "scoreChanged");
    expect(kinds).toEqual(["credibilityExcused", "credibilityGap", "scoreChanged"]);
  });
});
