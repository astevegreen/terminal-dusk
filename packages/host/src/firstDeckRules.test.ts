import { FIRST_DECK_CARDS } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { firstDeckCardArt, firstDeckCardPlayerText, firstDeckCardRules } from "./firstDeck.ts";

describe("firstDeckCardRules", () => {
  it("returns undefined for an unknown card", () => {
    expect(firstDeckCardRules("no-such-card")).toBeUndefined();
  });
  it("gives every first-deck card its own rules text", () => {
    expect(FIRST_DECK_CARDS.length).toBeGreaterThan(0);
    for (const card of FIRST_DECK_CARDS) expect(firstDeckCardRules(card.id), card.id).toBe(card.text.rules);
  });
});

describe("firstDeckCardArt (#775)", () => {
  it("returns undefined for an unknown card", () => {
    expect(firstDeckCardArt("no-such-card")).toBeUndefined();
  });
  it("gives every first-deck card its own art name", () => {
    for (const card of FIRST_DECK_CARDS) expect(firstDeckCardArt(card.id), card.id).toBe(card.text.art);
  });
});

describe("firstDeckCardPlayerText (#918)", () => {
  it("returns undefined for an unknown card", () => {
    expect(firstDeckCardPlayerText("no-such-card")).toBeUndefined();
  });
  it("gives every first-deck card its own player text", () => {
    for (const card of FIRST_DECK_CARDS) expect(firstDeckCardPlayerText(card.id), card.id).toBe(card.text.playerText);
  });
});
