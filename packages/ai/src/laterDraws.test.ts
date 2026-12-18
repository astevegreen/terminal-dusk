// laterDraws.ts: which draw of an answer the guess still decides, and the ways it can go, weighted by the numbers left.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { drawBranches, unfixedDraw } from "./laterDraws.ts";
import { newMapGame } from "./test/mapGames.ts";

const drawn = (deck: "lio" | "sae" | "world", value: number): GameEvent => ({
  kind: "contingencyDrawn",
  visibility: "public",
  deck,
  value,
});
const rebuilt = (deck: "lio" | "sae" | "world"): GameEvent => ({
  kind: "contingencyDeckReshuffled",
  visibility: "public",
  deck,
});

describe("unfixedDraw", () => {
  it("names the deck of the first draw past the fixed ones, in the events' order", () => {
    const events = [drawn("lio", 3), drawn("sae", 2), drawn("lio", 5)];
    expect(unfixedDraw(events, {})).toBe("lio");
    expect(unfixedDraw(events, { lio: 1 })).toBe("sae");
    expect(unfixedDraw(events, { lio: 1, sae: 1 })).toBe("lio");
    expect(unfixedDraw(events, { lio: 2, sae: 1 })).toBeNull();
  });

  it("skips a draw made after its deck was rebuilt: the game's generator orders it, not the guess", () => {
    const events = [drawn("sae", 1), rebuilt("sae"), drawn("sae", 4), drawn("world", 2)];
    expect(unfixedDraw(events, { sae: 1 })).toBe("world");
    expect(unfixedDraw(events, { sae: 1, world: 1 })).toBeNull();
  });
});

describe("drawBranches", () => {
  it("puts each different number left next, after the fixed ones, weighted by its share; the weights add up to 1", () => {
    const start = newMapGame(1);
    const state = {
      ...start,
      secret: { ...start.secret, contingency: { ...start.secret.contingency, lio: [6, 2, 5, 2, 1] } },
    };
    const branches = drawBranches(state, "lio", 1);
    expect(branches.map((b) => b.state.secret.contingency.lio)).toEqual([
      [6, 1, 2, 5, 2],
      [6, 2, 5, 2, 1],
      [6, 5, 2, 2, 1],
    ]);
    expect(branches.map((b) => b.weight)).toEqual([0.25, 0.5, 0.25]);
    expect(branches.reduce((sum, b) => sum + b.weight, 0)).toBe(1);
    // The input is not changed.
    expect(state.secret.contingency.lio).toEqual([6, 2, 5, 2, 1]);
  });
});
