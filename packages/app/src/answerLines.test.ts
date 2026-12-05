// The nine yes/no cards that had a bare Yes and No now show their own labels (#821), each restating the card's rules text.
import { firstDeckCardRules, firstDeckQuestionCards } from "@terminal-dusk/host/first-deck";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { answerLines } from "./answerLines.ts";

const FEWER = "each of its spends is worth 1 less for the rest of the turn (never below 1)";

/** [card, answering side, the Yes label, the No label] */
const ROWS: readonly (readonly [string, Side, string, string])[] = [
  [
    "e1-neu-002",
    "lio",
    `LIO spends 2 points on one action, then ${FEWER}.`,
    "On a Contingency draw of 3 or more, SAE spends 1 point placing influence at the end of the turn.",
  ],
  [
    "e1-neu-004",
    "lio",
    "If SAE says yes too: treaty in force, each side spends 2 points on one action, then Escalation drops by 1. If not, SAE spends 1 point on actions.",
    "If SAE says yes, LIO spends 1 point on actions. If not, treaty stalled and each side spends 1 point on actions.",
  ],
  [
    "e1-neu-004",
    "sae",
    "If LIO says yes too: treaty in force, each side spends 2 points on one action, then Escalation drops by 1. If not, LIO spends 1 point on actions.",
    "If LIO says yes, SAE spends 1 point on actions. If not, treaty stalled and each side spends 1 point on actions.",
  ],
  [
    "e1-neu-008",
    "lio",
    `On a Contingency draw of 3 or more, LIO spends 1 point on actions; then ${FEWER}.`,
    "Nothing happens to LIO.",
  ],
  [
    "e2-neu-003",
    "lio",
    "LIO spends 1 point on actions.",
    "Each of its spends is worth 1 more for the rest of the turn. On a Contingency draw of 3 or more, SAE spends 1 point placing influence at the end of the turn (2 points if SAE says no too).",
  ],
  [
    "e3-neu-001",
    "lio",
    `Draw from the Contingency deck: on 3 or more, LIO spends 1 point on actions; either way ${FEWER}.`,
    "If SAE says yes, LIO spends 1 point placing influence at the end of the turn. If not, nothing happens.",
  ],
  [
    "e3-neu-001",
    "sae",
    `Draw from the Contingency deck: on 3 or more, SAE spends 1 point on actions; either way ${FEWER}.`,
    "If LIO says yes, SAE spends 1 point placing influence at the end of the turn. If not, nothing happens.",
  ],
  [
    "e3-neu-002",
    "lio",
    `LIO spends 1 point on actions, then ${FEWER}.`,
    "Draw from the Contingency deck: on 3 or more, LIO spends 2 points on one action first. Then SAE spends 1 point on actions.",
  ],
  ["e3-neu-009", "lio", `LIO spends 1 point on actions, then ${FEWER}.`, "SAE spends 1 point on actions."],
  ["e3-neu-009", "sae", `SAE spends 1 point on actions, then ${FEWER}.`, "LIO spends 1 point on actions."],
  [
    "e2-neu-001",
    "lio",
    "Draw from the Contingency deck: on 3 or more, LIO spends 1 point on actions, then SAE spends 1 point on actions; otherwise SAE spends 1 point on actions.",
    "Nothing happens.",
  ],
  [
    "e3-lio-015",
    "lio",
    "Draw from LIO's Contingency deck: on 4 or more, LIO spends 1 point on actions; otherwise SAE spends 1 point on actions.",
    "Nothing happens.",
  ],
];

describe("answerLines: the nine cards that had a bare Yes and No", () => {
  it.each(ROWS)("%s shows its own two labels, filled in for %s", (card, side, yes, no) => {
    expect(answerLines(card, side, firstDeckCardRules(card))).toEqual({ yes, no });
  });

  it("every yes/no card in the first deck has two lines, so no bare Yes and No is left", () => {
    for (const id of firstDeckQuestionCards) {
      expect(answerLines(id, "lio", firstDeckCardRules(id)), id).toBeDefined();
    }
  });
});
