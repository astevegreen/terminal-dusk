// The later eras' runs together cover the issue's list for Era 2 and Era 3, the replay and watching in each era's
// theme, and the deadline ring (#785), each state in one run only.
import { describe, expect, it } from "vitest";
import {
  BASELINE_STATES,
  ERA_THEMES,
  GAME_OVER,
  inTheme,
  ISSUE_LATER_ERA_LIST,
  LATER_ERA_STATES,
  LIVE_STATES,
  PAGE_STATES,
  REPLAY_STATES,
} from "./laterEraStates.ts";

const runs = [...LIVE_STATES, ...REPLAY_STATES, ...PAGE_STATES];

describe("the later eras' screen states (#785)", () => {
  it("every state of the issue's list for the later eras is reached in Era 2's and Era 3's themes", () => {
    const named = Object.values(ISSUE_LATER_ERA_LIST).flat();
    expect([...named].sort()).toEqual([...LATER_ERA_STATES].sort());
    for (const theme of ["newsDesk", "dashboard"])
      for (const state of named) expect(LIVE_STATES).toContain(inTheme(theme, state));
  });

  it("game over is reached in the theme of the era the game ends in", () => {
    expect(LIVE_STATES).toContain(inTheme("dashboard", GAME_OVER));
  });

  it("the same states are taken in Era 1's theme too, so changing era can be compared state by state", () => {
    for (const state of BASELINE_STATES) expect(LIVE_STATES).toContain(inTheme("terminal", state));
  });

  it("a replay, watching live and the deadline ring are reached in each era's theme, with each era's longest card", () => {
    for (const theme of ERA_THEMES) {
      expect(REPLAY_STATES).toContain(inTheme(theme, "replay"));
      expect(REPLAY_STATES).toContain(inTheme(theme, "longest card text opened whole"));
      expect(PAGE_STATES).toContain(inTheme(theme, "watching live"));
      expect(PAGE_STATES).toContain(inTheme(theme, "deadline ring"));
    }
  });

  it("no state is in two runs", () => {
    expect(new Set(runs).size).toBe(runs.length);
  });
});
