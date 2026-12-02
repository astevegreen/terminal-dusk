// The nine yes/no cards that had a bare Yes and No now show their own labels (#821), each restating the card's rules text.
import { firstDeckCardRules, firstDeckQuestionCards } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { answerLines } from "./answerLines.ts";

const LABELLED = {
  "e1-neu-002": {
    yes: "LIO spends 2 points on one action, then its points cost 1 fewer for the rest of the turn (never below 1).",
    no: "Draw from the Contingency deck: on 3 or more, SAE spends 1 point placing influence at the end of the turn.",
  },
  "e1-neu-004": {
    yes: "If SAE says yes too: treaty in force, each side spends 2 points on one action, then Escalation drops by 1. If not, SAE spends 1 point on actions.",
    no: "If SAE says yes, LIO spends 1 point on actions. If not, treaty stalled and each side spends 1 point on actions.",
  },
  "e1-neu-008": {
    yes: "On a Contingency draw of 3 or more, LIO spends 1 point on actions; then its points cost 1 fewer for the rest of the turn (never below 1).",
    no: "Nothing happens to LIO.",
  },
  "e2-neu-003": {
    yes: "LIO spends 1 point on actions.",
    no: "Its points cost 1 more for the rest of the turn, then draw from the Contingency deck: on 3 or more, SAE spends 1 point placing influence at the end of the turn.",
  },
  "e3-neu-001": {
    yes: "Draw from the Contingency deck: on 3 or more, LIO spends 1 point on actions; either way its points cost 1 fewer for the rest of the turn (never below 1).",
    no: "If SAE says yes, LIO spends 1 point placing influence at the end of the turn. If not, nothing happens.",
  },
  "e3-neu-002": {
    yes: "LIO spends 1 point on actions, then its points cost 1 fewer for the rest of the turn (never below 1).",
    no: "Draw from the Contingency deck: on 3 or more, LIO spends 2 points on one action first. Then SAE spends 1 point on actions.",
  },
  "e3-neu-009": {
    yes: "LIO spends 1 point on actions, then its points cost 1 fewer for the rest of the turn (never below 1).",
    no: "SAE spends 1 point on actions.",
  },
  "e2-neu-001": {
    yes: "Draw from the Contingency deck: on 3 or more, LIO spends 1 point on actions, then SAE spends 1 point on actions; otherwise SAE spends 1 point on actions.",
    no: "Nothing happens.",
  },
  "e3-lio-015": {
    yes: "Draw from LIO's Contingency deck: on 4 or more, LIO spends 1 point on actions; otherwise SAE spends 1 point on actions.",
    no: "Nothing happens.",
  },
} as const;

describe("answerLines: the nine cards that had a bare Yes and No", () => {
  for (const [id, lines] of Object.entries(LABELLED)) {
    it(`${id} shows its own two labels, filled in for LIO`, () => {
      expect(answerLines(id, "lio", firstDeckCardRules(id))).toEqual(lines);
    });
  }

  it("e3-neu-009 reads for SAE with the sides swapped", () => {
    expect(answerLines("e3-neu-009", "sae", undefined)).toEqual({
      yes: "SAE spends 1 point on actions, then its points cost 1 fewer for the rest of the turn (never below 1).",
      no: "LIO spends 1 point on actions.",
    });
  });

  it("every yes/no card in the first deck has two lines, so no bare Yes and No is left", () => {
    for (const id of firstDeckQuestionCards) {
      expect(answerLines(id, "lio", firstDeckCardRules(id)), id).toBeDefined();
    }
  });
});
