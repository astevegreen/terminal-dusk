// Which side goes first in an era's event (#1106; the owner, 24 Dec 2026): the side behind on the score track, and with
// the track level the one the rule for equal lead cards names (leadOrder.ts). The card data asks it with an `if`.
import { describe, expect, it } from "vitest";
import { createGame } from "./index.ts";
import type { Condition, GameState, Side, Step } from "./index.ts";
import { testCondition } from "./conditions.ts";
import { choose, makeSetup, marker, ruleset, sideCard, startAtPlay, withCards } from "./test/game.ts";

const goesFirst = (side: Side): Condition => ({ op: "goesFirst", side });
const at = (turn: number, score?: number): GameState => {
  const state = startAtPlay();
  return { ...state, public: { ...state.public, turn, ...(score === undefined ? {} : { score }) } };
};
const none = () => undefined;

describe("goesFirst", () => {
  it.each<[string, GameState, Side]>([
    ["LIO behind", at(4, 2), "lio"],
    ["SAE behind", at(4, -1), "sae"],
    ["LIO behind, on SAE's turn for ties", at(2, 1), "lio"],
    ["a level score on turn 4", at(4, 0), "sae"],
    ["a level score on turn 3", at(3, 0), "lio"],
    ["no score track, turn 4", at(4), "sae"],
  ])("%s", (_case, state, first) => {
    for (const side of ["lio", "sae"] as const) {
      expect(testCondition(state, goesFirst(side), none, undefined)).toBe(side === first);
    }
  });

  const check = (card: Step[], event: Step[] = [marker("ran")]) => {
    const rs = { ...withCards(sideCard("l1", 1, card)), eraEvents: [{ id: "x1", era: "era-2", effect: event }] };
    const r = createGame(rs, makeSetup(), "seed-1");
    return r.ok ? "ok" : r.error.message;
  };
  const test = (cond: unknown): Step => ({ op: "if", cond: cond as Condition, then: [marker("yes")] });

  it("only an era's event may ask it: a card's effect that does is refused, at any depth", () => {
    expect(check([], [choose("a"), test(goesFirst("sae"))])).toBe("ok");
    const inside: Step = { op: "if", cond: { op: "has", marker: "m" }, then: [], else: [test(goesFirst("lio"))] };
    for (const steps of [[test(goesFirst("lio"))], [inside]]) {
      expect(check(steps)).toMatch(/^Card l1's effect tests which side goes first/);
    }
    expect(ruleset.eraEvents).toBeUndefined();
  });

  it("names LIO or SAE, and no trigger may filter on it", () => {
    expect(check([], [test({ op: "goesFirst", side: "both" })])).toMatch(/goesFirst with a side/);
    const filter = goesFirst("lio") as never;
    const trigger: Step = {
      op: "trigger",
      hook: "cardPlayed",
      filter,
      do: [marker("x")],
      duration: { kind: "turnEnd" },
    };
    expect(check([trigger])).toMatch(/not a has or playedBy test/);
  });
});
