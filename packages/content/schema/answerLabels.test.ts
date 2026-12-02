// A card's optional Yes/No answer labels (#821).
import { describe, expect, it } from "vitest";
import { issuesOf, validCard } from "./test/cards.ts";

const withAnswers = (answers: unknown) => {
  const card = validCard() as { text: Record<string, unknown> };
  return { ...card, text: { ...card.text, answers } };
};

describe("card schema: answer labels", () => {
  it("accepts yes and no labels that use {side} and {rival}", () => {
    expect(issuesOf(withAnswers({ yes: "{side} spends 1 point.", no: "{rival} spends 1 point." }))).toEqual([]);
  });

  it("refuses a placeholder other than {side} and {rival}", () => {
    expect(issuesOf(withAnswers({ yes: "{who} spends 1 point.", no: "Nothing happens." })).length).toBeGreaterThan(0);
  });

  it("refuses an empty label and a label that is too long", () => {
    expect(issuesOf(withAnswers({ yes: "", no: "Nothing happens." })).length).toBeGreaterThan(0);
    expect(issuesOf(withAnswers({ yes: "x".repeat(201), no: "Nothing happens." })).length).toBeGreaterThan(0);
  });
});
