// A card that asks each side its own question (#1106, P1), on the made-up card of the two-questions deck: each side is
// given its own question and its own Yes and No labels, and every other card reads the same for either side. The
// deck's other made-up card asks one shared question: the same question for either side, each with its own labels.
import "./test/twoQuestionsDeck.ts";
import { describe, expect, it } from "vitest";
import { firstDeckCardAnswers, firstDeckCardQuestion, firstDeckQuestionCards } from "./firstDeck.ts";

const CARD = "test-two-questions";
const SHARED = "test-shared-question";

describe("a card that asks one shared question, with each side's own answers", () => {
  it("asks either side, or none, the same question", () => {
    for (const side of ["lio", "sae", undefined] as const)
      expect(firstDeckCardQuestion(SHARED, side)).toBe("Press on?");
    expect(firstDeckQuestionCards).toContain(SHARED);
  });

  it("gives each side its own Yes and No labels", () => {
    expect(firstDeckCardAnswers(SHARED, "lio")?.no).toContain("{rival} spends 2 points on one action.");
    expect(firstDeckCardAnswers(SHARED, "sae")?.no).toContain("{side} spends 1 point on actions.");
  });
});

describe("a card that asks each side its own question", () => {
  it("gives each side its own question", () => {
    expect(firstDeckCardQuestion(CARD, "lio")).toBe("Publish the models?");
    expect(firstDeckCardQuestion(CARD, "sae")).toBe("Copy them?");
  });

  it("gives both questions, each with its side, when no side asks", () => {
    expect(firstDeckCardQuestion(CARD)).toBe("LIO: Publish the models? SAE: Copy them?");
    expect(firstDeckQuestionCards).toContain(CARD);
  });

  it("gives each side its own Yes and No labels", () => {
    expect(firstDeckCardAnswers(CARD, "lio")?.yes).toContain("spends 2 points");
    expect(firstDeckCardAnswers(CARD, "sae")?.yes).toContain("published");
    expect(firstDeckCardAnswers(CARD, "sae")?.no).toBe("{side} spends 1 point on actions.");
  });

  it("leaves a one-question card the same for either side", () => {
    expect(firstDeckCardQuestion("e1-neu-004", "lio")).toBe("Ratify?");
    expect(firstDeckCardQuestion("e1-neu-004", "sae")).toBe("Ratify?");
    expect(firstDeckCardAnswers("e1-neu-004", "lio")).toEqual(firstDeckCardAnswers("e1-neu-004", "sae"));
  });
});
