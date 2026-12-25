// The deck with a made-up card that asks each side its own question (twoQuestionsDeck.ts) can stand in for the first
// deck, and that card keeps the rules that the real one will have to keep.
import { describe, expect, it } from "vitest";
import * as shipped from "../firstDeck.ts";
import * as two from "./twoQuestionsDeck.ts";

describe("the two-questions test deck", () => {
  it("exports the names the first deck exports, so it can take its place, and its made-up card", () => {
    expect(Object.keys(two).sort()).toEqual([...Object.keys(shipped), "TWO_QUESTIONS_CARD"].sort());
  });

  it("holds the made-up card once, in Era 1, under its name", () => {
    const { id, text } = two.TWO_QUESTIONS_CARD;
    expect(two.FIRST_DECK_CARDS.filter((c) => c.id === id)).toHaveLength(1);
    expect(two.ERA_1_CARDS.filter((c) => c.id === id)).toHaveLength(1);
    expect(two.FIRST_DECK_RULESET.cards.map((c) => c.id)).toContain(id);
    expect(two.cardName(id)).toBe(text.name);
    expect(shipped.FIRST_DECK_CARDS.map((c) => c.id)).not.toContain(id);
  });

  it("asks each side its own question, LIO's first", () => {
    const { rules } = two.TWO_QUESTIONS_CARD.text;
    expect(two.sideQuestions(rules)).toEqual({ lio: "Publish the models?", sae: "Copy them?" });
  });
});
