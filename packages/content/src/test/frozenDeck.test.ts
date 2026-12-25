// The frozen deck (frozenDeck.ts) can stand in for the first deck: the same export names, and every card and scenario
// still passes today's schemas (loading the module parses them all).
import { describe, expect, it } from "vitest";
import * as shipped from "../firstDeck.ts";
import * as frozen from "./frozenDeck.ts";

describe("the frozen deck", () => {
  it("exports the names the first deck exports, so it can take its place", () => {
    expect(Object.keys(frozen).sort()).toEqual(Object.keys(shipped).sort());
  });

  it("holds the whole of the deck it was taken from, in every era", () => {
    expect(frozen.ERA_1_CARDS).toHaveLength(30);
    expect(frozen.FIRST_DECK_CARDS).toHaveLength(97);
    const counted = [frozen.ERA_1_CARDS, frozen.ERA_2_CARDS, frozen.ERA_3_CARDS, frozen.FUTURE_CARDS];
    expect(counted.flat()).toHaveLength(frozen.FIRST_DECK_CARDS.length);
  });
});
