// #1164's arena replay (hard v medium, seed w12l, six-region game 38): Hard as LIO played SAE's +1 card for points at
// Escalation 5, a crisis whatever SAE did, though it held cards that raise nothing; a playout rated it highest, and
// Hard lost the game to that crisis. Hard now never searches a sure crisis while it has another answer.
import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, PlayerView, Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hardAnswer, withoutSureCrises } from "./hard.ts";
import { seededRandom } from "./random.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";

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

/** LIO's view at its first card play of an Easy game, set to Escalation `level` and holding r1 and x6. */
function playAt(level: number): PlayerView {
  let found: TestState | null = null;
  playEasy(escalationRuleset, newMapGame(2), EASY_WEIGHTS, seededRandom(2), {
    applied: (before) => {
      if (found === null && before.public.pending.some((d) => d.kind === "playCardAs" && d.side === "lio"))
        found = before;
    },
  });
  if (found === null) throw new Error("no LIO card play in the game");
  const view = viewFor(found, "lio");
  return {
    ...view,
    public: { ...view.public, escalation: level },
    mine: { ...view.mine!, hand: ["r1", "x6"] },
  } as PlayerView;
}

describe("Hard's search leaves out a sure crisis while it has another answer (#1164)", () => {
  it("Hard plays x6 at 5, never SAE's +1 card, whatever its guesses", () => {
    const view = playAt(5);
    for (let seed = 1; seed <= 4; seed++) {
      const answer = hardAnswer(rules, view, "lio", HARD_WEIGHTS, seededRandom(seed));
      expect(answer).toMatchObject({ kind: "playCardAs", card: "x6" });
    }
  });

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
