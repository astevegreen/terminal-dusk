// #1164's arena replay (hard v medium, seed w12l, six-region game 38): Hard as LIO played SAE's +1 card for points at
// Escalation 5, a crisis whatever SAE did, though it held cards that raise nothing; a playout rated it highest, and
// Hard lost the game to that crisis. Hard now never searches a sure crisis while it has another answer.
import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, PlayerView, Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { withoutSureCrises } from "./hard.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";

// r1 is SAE's card and raises Escalation by 1; its event runs whenever LIO plays it. x6 is neutral and does nothing.
const r1: CardDef = { id: "r1", era: "test", ops: 3, affiliation: "sae", effect: [{ op: "escalate", by: 1 }] };
const rules: Ruleset = { ...escalationRuleset, cards: [...escalationRuleset.cards, r1] };
const points = (card: string): AnswerValue => ({ kind: "playCardAs", card, as: "points" });

/** LIO's view with Escalation at `level`, holding r1 and x6. */
function lioAt(level: number): PlayerView {
  const view = viewFor(newMapGame(2), "lio");
  return {
    ...view,
    public: { ...view.public, escalation: level },
    mine: { ...view.mine!, hand: ["r1", "x6"] },
  } as PlayerView;
}

describe("Hard's search leaves out a sure crisis while it has another answer (#1164)", () => {
  it("at 5, SAE's +1 card for points is left out, though Medium ranked it first", () => {
    expect(withoutSureCrises(rules, lioAt(5), "lio", [points("r1"), points("x6")])).toEqual([points("x6")]);
  });

  it("at 4 the same card is no sure crisis, so both stay, in Medium's order", () => {
    expect(withoutSureCrises(rules, lioAt(4), "lio", [points("r1"), points("x6")])).toEqual([
      points("r1"),
      points("x6"),
    ]);
  });

  it("when every answer is a sure crisis, all stay: Hard still has to answer", () => {
    expect(withoutSureCrises(rules, lioAt(5), "lio", [points("r1")])).toEqual([points("r1")]);
  });
});
