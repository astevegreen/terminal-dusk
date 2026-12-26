// The two lines under Yes and No, picked out of a card's own rules text (#776).
import { firstDeckCardRules, firstDeckQuestionCards } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { YES_NO_LINE_MAX, splitYesNo } from "./yesNoLines.ts";

const CHIP_CHOKEPOINT =
  'LIO chooses: Bring the allies in? If yes, (draw from LIO\'s Contingency deck, then if the result is 3 or more, record "chokepoint sealed", then LIO spends 3 points on one action; otherwise, record "controls leak", then LIO spends 1 point on actions); if no, LIO spends 2 points on one action.';

/**
 * The yes/no cards that have no two lines, which the pull request lists as design questions for the owner: the
 * cards that ask both sides, the cards with only a "yes" part, and any whose lines pass the length cap (none now: the longest fits at both sizes).
 */
export const FALLBACK_CARDS: readonly string[] = [
  "e1-neu-001",
  "e1-neu-002",
  "e1-neu-004",
  "e1-neu-008",
  "e1-neu-010",
  "e2-neu-003",
  "e2-neu-006",
  "e2-neu-009",
  "e3-neu-001",
  "e3-neu-002",
  "e3-neu-007",
  "e3-neu-009",
  "ef-neu-001",
];

describe("splitYesNo", () => {
  it("a yes part with branches in brackets keeps them (Chip Chokepoint as it once read)", () => {
    expect(splitYesNo(CHIP_CHOKEPOINT)).toEqual({
      yes: 'Draw from LIO\'s Contingency deck, then if the result is 3 or more, record "chokepoint sealed", then LIO spends 3 points on one action; otherwise, record "controls leak", then LIO spends 1 point on actions.',
      no: "LIO spends 2 points on one action.",
    });
  });

  it("ends the no line at its sentence: what follows stays on the card", () => {
    const text =
      "SAE chooses: Join? If yes, SAE spends 1 point on actions; if no, LIO spends 1 point on actions. Lower Escalation by 1.";
    expect(splitYesNo(text)).toEqual({ yes: "SAE spends 1 point on actions.", no: "LIO spends 1 point on actions." });
  });

  it("splits at a capital If no after a sentence, and keeps the bracketed no part's words", () => {
    const text = "LIO chooses: Buy in? If yes, LIO spends 2 points; either way, SAE spends 1. If no, LIO spends 1.";
    expect(splitYesNo(text)).toEqual({ yes: "LIO spends 2 points; either way, SAE spends 1.", no: "LIO spends 1." });
  });

  it("does not split at an if no inside brackets", () => {
    const text = "LIO chooses: Go? If yes, (a; if no, b); if no, c.";
    expect(splitYesNo(text)).toEqual({ yes: "A; if no, b.", no: "C." });
  });

  it("gives nothing for a card with no yes part and no part: Yes and No show bare", () => {
    expect(splitYesNo("Draw a card.")).toBeUndefined();
    expect(splitYesNo(undefined)).toBeUndefined();
    expect(splitYesNo("LIO chooses: Go? If yes, LIO spends 1 point on actions.")).toBeUndefined();
    expect(splitYesNo("Each side chooses: Ratify? If LIO says yes, X; otherwise, Y.")).toBeUndefined();
  });

  it("gives nothing when a line is longer than the room", () => {
    const text = `LIO chooses: Go? If yes, ${"x".repeat(YES_NO_LINE_MAX)}; if no, y.`;
    expect(splitYesNo(text)).toBeUndefined();
    expect(splitYesNo(text, YES_NO_LINE_MAX + 10)).toBeDefined();
  });
});

/** [card, the Yes line, the No line]: the Era 2 cards of the overhaul that ask one side (#1106). */
const ERA_2_LINES: readonly (readonly [string, string, string])[] = [
  [
    "e2-lio-002",
    "Lower Escalation by 1, then SAE spends 1 point placing influence, then LIO spends 2 points on one action.",
    "LIO spends 1 point on actions.",
  ],
  [
    "e2-lio-004",
    "Raise Escalation by 1 if LIO played this card, then LIO spends 3 points on one action, then at the end of this turn, SAE spends 1 point placing influence.",
    "LIO spends 2 points on one action, then lower Escalation by 1.",
  ],
  ["e2-lio-006", "SAE's hand is shown to LIO.", "LIO spends 1 point placing influence."],
  [
    "e2-lio-011",
    "Draw from SAE's Contingency deck, then if the result is 4 or more, add 2 SAE influence in Lebanon; otherwise, add 2 LIO influence in Syria.",
    "Lower Escalation by 1.",
  ],
  ["e2-lio-013", "Add 2 SAE influence in Pakistan.", "Add 2 SAE influence in India, then lower Escalation by 1."],
  [
    "e2-lio-008",
    "SAE's hand is shown to LIO, then LIO spends 1 point on actions, then SAE spends 1 point on actions.",
    "Nothing happens.",
  ],
  [
    "e2-sae-001",
    "Draw from LIO's Contingency deck, then if the result is 4 or more, LIO spends 1 point on actions; otherwise, move the score track 2 steps towards SAE.",
    "SAE spends 1 point on actions.",
  ],
  ["e2-sae-011", "Move the score track 1 step towards SAE.", "SAE spends 1 point on actions."],
  [
    "e2-lio-010",
    "LIO spends 1 point placing influence, then lower Escalation by 1.",
    "Move the score track 1 step towards LIO.",
  ],
  [
    "e2-lio-015",
    "SAE spends 3 points placing influence in Georgia, Ukraine or Kyrgyzstan, then move the score track 1 step towards LIO.",
    "SAE spends 1 point placing influence.",
  ],
  ["e2-sae-014", "Add 2 LIO influence in Georgia.", "Add 1 LIO influence in Poland."],
  [
    "e2-sae-015",
    "Add 2 LIO influence in Nigeria, then add 1 SAE influence in South Africa.",
    "LIO spends 1 point placing influence.",
  ],
  [
    "e2-sae-005",
    "For the rest of this turn, each spend by SAE is worth 1 less (never below 1).",
    "LIO spends 1 point placing influence.",
  ],
  [
    "e2-neu-001",
    "LIO spends 3 points on one action, then SAE spends 1 point placing influence.",
    "LIO spends 2 points on one action.",
  ],
  [
    "e2-neu-005",
    "Draw from the Contingency deck of the side that played this card, then if the result is 4 or more, SAE spends 3 points on one action; otherwise, LIO spends 3 points on one action.",
    "LIO spends 1 point on actions, then SAE spends 1 point on actions.",
  ],
  [
    "e2-neu-007",
    "LIO spends 2 points on one action, then add 2 SAE influence in Serbia, then add Lasting: Precedent set.",
    "Add 1 LIO influence in Serbia, then LIO spends 1 point placing influence.",
  ],
];

describe("the two lines of the new Era 2 cards", () => {
  // The cards with answer lines of their own show those to a player instead (answerLines.test.ts).
  it.each(ERA_2_LINES)("%s's rules text splits into the Yes and No parts", (card, yes, no) => {
    expect(splitYesNo(firstDeckCardRules(card))).toEqual({ yes, no });
  });
});

/** [card, its Yes line, its No line], for the new Era 3 cards that ask one side: those with labels of their own show those instead. */
const ERA_3_LINES: readonly (readonly [string, string, string])[] = [
  [
    "e3-lio-002",
    "Draw from LIO's Contingency deck, then if the result is 4 or more, move the score track 1 step towards LIO, then LIO spends 1 point placing influence; otherwise, add 2 SAE influence in Pakistan.",
    "Add 3 LIO influence in Pakistan.",
  ],
  [
    "e3-lio-006",
    "LIO spends 2 points placing influence, then move the score track 1 step towards LIO.",
    "LIO spends 3 points on one action.",
  ],
  ["e3-lio-013", "Add 2 SAE influence in Libya.", "SAE spends 1 point placing influence."],
  ["e3-lio-016", "Add 3 LIO influence in Syria, then add 1 SAE influence in Turkey.", "LIO spends 1 point on actions."],
  ["e3-lio-017", "Move the score track 1 step towards SAE.", "Add 3 SAE influence in Libya."],
  [
    "e3-lio-018",
    "Lower Escalation by 1, then SAE spends 1 point placing influence.",
    "Add 3 SAE influence in Iran, then LIO spends 1 point placing influence.",
  ],
  [
    "e3-neu-003",
    "Lower Escalation by 1, then move the score track 1 step towards LIO, then SAE spends 1 point placing influence.",
    "Move the score track 1 step towards SAE, then LIO spends 1 point on actions.",
  ],
  [
    "e3-neu-004",
    "Add 1 LIO influence in Germany, then SAE spends 1 point placing influence.",
    "Add 1 SAE influence in Italy and add 1 SAE influence in Greece.",
  ],
  ["e3-sae-004", "Add 1 LIO influence in Ukraine.", "LIO spends 1 point placing influence in Europe."],
  [
    "e3-sae-009",
    "Add 3 SAE influence in South Africa.",
    "Add 2 SAE influence in Brazil, then add 1 SAE influence in India.",
  ],
  [
    "e3-sae-013",
    "Add 3 LIO influence in Greece, then SAE spends 1 point placing influence.",
    "LIO spends 1 point on actions.",
  ],
  ["e3-neu-008", "Move the score track 1 step towards SAE.", "SAE spends 1 point on actions."],
  [
    "e3-lio-009",
    "Add 3 LIO influence in Turkey.",
    "Add 2 LIO influence in Finland, then LIO spends 1 point placing influence.",
  ],
  [
    "e3-sae-011",
    "Move the score track 1 step towards LIO, then at the end of this turn, SAE spends 1 point placing influence.",
    "Add 1 LIO influence in Taiwan.",
  ],
];

describe("the two lines of the new Era 3 cards", () => {
  it.each(ERA_3_LINES)("%s's rules text splits into the Yes and No parts", (card, yes, no) => {
    expect(splitYesNo(firstDeckCardRules(card))).toEqual({ yes, no });
  });
});

describe("every yes/no card of the first deck", () => {
  it("splits into two lines, or is on the fallback list the pull request names", () => {
    const unsplit = firstDeckQuestionCards.filter((id) => splitYesNo(firstDeckCardRules(id)) === undefined);
    expect(unsplit.toSorted()).toEqual(FALLBACK_CARDS.toSorted());
    expect(firstDeckQuestionCards.length).toBeGreaterThan(30);
  });
});
