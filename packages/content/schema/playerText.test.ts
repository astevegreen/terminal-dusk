// A card's optional player text (#917): display data beside the exact rules text, capped so it fits the card face.
import { describe, expect, it } from "vitest";
import { PLAYER_TEXT_MAX } from "./card.ts";
import { issuesOf, validCard } from "./test/cards.ts";

const withText = (extra: Record<string, unknown>) => {
  const card = validCard() as { text: Record<string, unknown> };
  return { ...card, text: { ...card.text, ...extra } };
};

// The four examples the issue gives (the report's design question 2), each of which must fit.
const ISSUE_EXAMPLES = [
  "Both sides secretly choose whether to ratify. Both ratify: each side spends 2 points on one action, then Escalation drops by 1. Only one ratifies: the side that refused spends 1 point. Neither ratifies: each side spends 1 point.",
  "Draw from SAE's deck (the World deck if LIO played this). 3 or more: SAE spends 2 points on one action. Otherwise: the ring is exposed and LIO spends 1 point.",
  "Lasting: Intervention fatigue. SAE spends 1 point now, and 1 more placing influence at the end of the turn.",
  "SAE spends 3 points on one action (2 if LIO played this). Then Escalation rises by 1.",
];

describe("card schema: player text", () => {
  it("accepts a card without a player text, and with one", () => {
    expect(issuesOf(validCard())).toEqual([]);
    expect(issuesOf(withText({ playerText: "LIO spends 1 point." }))).toEqual([]);
  });

  it(`accepts a player text of ${PLAYER_TEXT_MAX} characters and refuses one longer, or an empty one`, () => {
    expect(issuesOf(withText({ playerText: "x".repeat(PLAYER_TEXT_MAX) }))).toEqual([]);
    expect(issuesOf(withText({ playerText: "x".repeat(PLAYER_TEXT_MAX + 1) })).length).toBeGreaterThan(0);
    expect(issuesOf(withText({ playerText: "" })).length).toBeGreaterThan(0);
  });

  it("fits each of the issue's four examples", () => {
    for (const example of ISSUE_EXAMPLES) expect(issuesOf(withText({ playerText: example })), example).toEqual([]);
  });

  it("refuses a platform variant that changes the player text: variants change wording of name and rules only", () => {
    expect(issuesOf(withText({ variants: { web: { playerText: "Other words." } } })).length).toBeGreaterThan(0);
  });
});
