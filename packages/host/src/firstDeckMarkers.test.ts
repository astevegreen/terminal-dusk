// Which first-deck card sets each lasting marker (#920): the chip of a lasting marker opens the card that set it.
import { describe, expect, it } from "vitest";
import { firstDeckMarkerCard } from "./firstDeck.ts";

describe("the card that sets a lasting marker", () => {
  it("is the one card whose effect records that label, for each of the twelve", () => {
    const labels = {
      "union founded": "e1-lio-001",
      "hollow assurance": "e1-lio-002",
      "intervention fatigue": "e1-sae-001",
      "one country, two systems": "e1-sae-002",
      "coalition fractures": "e2-sae-001",
      "programme revealed": "e2-neu-006",
      "precedent set": "e2-neu-007",
      "proxy war": "e3-sae-008",
      "Kosovo War": "e1-lio-015",
      "Korean Crisis": "e1-sae-014",
      "Embassy Bombings": "e1-neu-011",
      "Second Chechen War": "e1-sae-004",
    };
    for (const [label, card] of Object.entries(labels)) expect(firstDeckMarkerCard(label), label).toBe(card);
  });

  it("is undefined for a label no card records", () => {
    expect(firstDeckMarkerCard("no such label")).toBeUndefined();
    expect(firstDeckMarkerCard("")).toBeUndefined();
  });
});
