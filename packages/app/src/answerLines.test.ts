// The nine yes/no cards that had a bare Yes and No now show their own labels (#821), each restating the card's rules text.
import { firstDeckCardRules, firstDeckQuestionCards } from "@terminal-dusk/host/first-deck";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { answerLines } from "./answerLines.ts";

const FEWER = "each of its spends is worth 1 less for the rest of the turn (never below 1)";

/** [card, answering side, the Yes label, the No label] */
const ROWS: readonly (readonly [string, Side, string, string])[] = [
  ["e1-neu-002", "lio", "LIO adds 3 influence in South Korea.", "LIO spends 1 point on actions."],
  [
    "e1-neu-004",
    "lio",
    "If SAE says yes too, each side spends 2 points on one action, then Escalation drops by 1. If not, SAE spends 1 point on actions.",
    "If SAE says yes, LIO spends 1 point on actions. If not, each side spends 1 point on actions.",
  ],
  [
    "e1-neu-004",
    "sae",
    "If LIO says yes too, each side spends 2 points on one action, then Escalation drops by 1. If not, LIO spends 1 point on actions.",
    "If LIO says yes, SAE spends 1 point on actions. If not, each side spends 1 point on actions.",
  ],
  [
    "e1-neu-008",
    "lio",
    "At the end of this turn, LIO spends 3 points placing influence.",
    "LIO spends 3 points on one action.",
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
    "Draw from your Contingency deck: on 4 or more, LIO spends 1 point on actions; otherwise SAE spends 1 point on actions.",
    "Nothing happens.",
  ],
];

/** The line without its "(you)" and "(your rival)" marks. */
const plain = (text: string): string => text.replaceAll(" (you)", "").replaceAll(" (your rival)", "");

describe("answerLines: the nine cards that had a bare Yes and No", () => {
  it.each(ROWS)("%s shows its own two labels, filled in for %s", (card, side, yes, no) => {
    const lines = answerLines(card, side, firstDeckCardRules(card))!;
    expect({ yes: plain(lines.yes), no: plain(lines.no) }).toEqual({ yes, no });
  });

  it("marks who is you and who is your rival, so a No about the rival reads as one (#1156)", () => {
    expect(answerLines("e2-neu-003", "sae", firstDeckCardRules("e2-neu-003"))).toEqual({
      yes: "SAE (you) spends 1 point on actions.",
      no: "Each of its spends is worth 1 more for the rest of the turn. On a Contingency draw of 3 or more, LIO (your rival) spends 1 point placing influence at the end of the turn (2 points if LIO (your rival) says no too).",
    });
  });

  it("says what a spend is worth now when a modifier in force changes it (playtest round 4)", () => {
    const more = { mod: { hook: "opsValue" as const, side: "sae" as const, add: 1 } };
    const less = { mod: { hook: "opsValue" as const, side: "both" as const, add: -1, min: 1 } };
    const yes = (card: string, modifiers: (typeof more | typeof less)[], together = false, side: Side = "sae") =>
      answerLines(card, side, firstDeckCardRules(card), { modifiers, together })!.yes;
    // Partnership for Peace: the question said 1 point and SAE got 2.
    expect(yes("e1-lio-012", [more])).toBe("SAE spends 1 point (worth 2 now) on actions.");
    expect(yes("e1-lio-012", [])).toBe("SAE spends 1 point on actions.");
    expect(yes("e1-lio-012", [less])).toBe("SAE spends 1 point on actions.");
    // Taiwan Strait Crisis: LIO answers, and the spend it hands SAE is certain, as only one side chooses.
    expect(yes("e1-sae-007", [less], false, "lio")).toContain("SAE spends 2 points (worth 1 now) on one action");
    // Both answer at once: only the player's own spends are certain.
    expect(yes("e1-neu-004", [more], true)).toContain("each side spends 2 points (worth 3 now for SAE) on one action");
    expect(yes("e1-neu-004", [more], true, "lio")).not.toContain("worth");
  });

  it("leaves a spend at the turn's end as printed, since the modifiers may change before it", () => {
    const now = { modifiers: [{ mod: { hook: "opsValue" as const, side: "lio" as const, add: 1 } }], together: false };
    const lines = answerLines("e1-lio-014", "sae", firstDeckCardRules("e1-lio-014"), now)!;
    expect(lines.no).toBe("At the end of this turn, LIO spends 1 point placing influence.");
  });

  it("no answer changes a side's spends before that side's spend at once, so the worth said is what it gives", () => {
    for (const id of firstDeckQuestionCards) {
      const lines = answerLines(id, "lio", firstDeckCardRules(id))!;
      for (const line of [lines.yes, lines.no])
        for (const side of ["LIO", "SAE"]) {
          const changed = line.search(new RegExp(`each spend by ${side}|each of its spends`, "i"));
          const after = changed < 0 ? "" : line.slice(changed).split("otherwise")[0]!;
          expect(after, id).not.toMatch(new RegExp(`${side} spends \\d+ points?\\b(?! placing)`));
        }
    }
  });

  it("every yes/no card in the first deck has two lines, so no bare Yes and No is left", () => {
    for (const id of firstDeckQuestionCards) {
      expect(answerLines(id, "lio", firstDeckCardRules(id)), id).toBeDefined();
    }
  });
});
