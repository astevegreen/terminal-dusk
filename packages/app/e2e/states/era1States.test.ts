// The Era 1 runs together cover every state #785 lists for Era 1, each state in one run only (#785).
import { describe, expect, it } from "vitest";
import { ERA1_GAME_STATES, ERA1_SCREEN_STATES, ERA1_STATES, LARGE_SCREEN_ONLY, statesAt } from "./era1States.ts";

describe("Era 1's screen states (#785)", () => {
  const runs = [...ERA1_GAME_STATES, ...ERA1_SCREEN_STATES];

  it("the runs reach every listed state, and nothing the list leaves out", () => {
    expect([...runs].sort()).toEqual([...ERA1_STATES].sort());
  });

  it("no state is in two runs, nor twice in the list", () => {
    expect(new Set(runs).size).toBe(runs.length);
    expect(new Set(ERA1_STATES).size).toBe(ERA1_STATES.length);
  });

  it("a phone run skips only the large screen's own states, and a large screen reaches them all", () => {
    expect(statesAt(ERA1_GAME_STATES, 844)).toEqual(ERA1_GAME_STATES.filter((s) => !LARGE_SCREEN_ONLY.includes(s)));
    expect(statesAt(ERA1_GAME_STATES, 1280)).toEqual([...ERA1_GAME_STATES]);
    for (const state of LARGE_SCREEN_ONLY) expect(runs).toContain(state);
  });
});
