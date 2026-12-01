// Where a card's picture comes from (#775): a file in src/assets/art named after the card's art name. No pictures
// exist yet, so every first-deck card has none and shows its placeholder (playedCard.dom.test.tsx draws both).
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { artLookup, firstDeckArt } from "./cardArt.ts";

describe("artLookup", () => {
  const files = {
    "../assets/art/e1-lio-001.webp": "/assets/e1-lio-001-abc.webp",
    "../assets/art/e2-sae-004.png": "/assets/e2-sae-004-def.png",
    "../assets/art/README.md": "/assets/readme",
    "../assets/other/e1-lio-002.webp": "/assets/elsewhere.webp",
  };
  const url = artLookup(files);

  it("finds a picture by the card's art name, whatever its type", () => {
    expect(url("art/e1-lio-001")).toBe("/assets/e1-lio-001-abc.webp");
    expect(url("art/e2-sae-004")).toBe("/assets/e2-sae-004-def.png");
  });

  it("has none for a name with no file, a file outside the art folder, or no name", () => {
    expect(url("art/e1-lio-999")).toBeUndefined();
    expect(url("art/e1-lio-002")).toBeUndefined();
    expect(url("art/README")).toBeUndefined();
    expect(url("e1-lio-001")).toBeUndefined();
    expect(url(undefined)).toBeUndefined();
  });
});

describe("firstDeckArt", () => {
  it("has no picture for any first-deck card yet, so each shows its placeholder", () => {
    for (const card of firstDeckRuleset.cards) expect(firstDeckArt(card.id), card.id).toBeUndefined();
  });
});
