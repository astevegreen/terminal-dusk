// The summary line of the rival's move (#892), built from the move's events alone.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { moveSummary } from "./moveSummary.ts";

const NAMES: Record<string, string> = { pl: "Poland", ua: "Ukraine" };
const country = (id: string): string => NAMES[id] ?? id;
const spent = (amount: number): GameEvent => ({ kind: "pointsSpent", visibility: "public", side: "sae", amount });
const placed = (id: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side: "sae",
  country: id,
  cost: 1,
});

describe("the summary of the rival's move", () => {
  it("says who played, for how many points, and each country's change, adding repeats up", () => {
    const trail = [spent(3), placed("pl"), placed("ua"), placed("ua")];
    expect(moveSummary(trail, "lio", country)).toBe("SAE played for 3 points: Poland +1, Ukraine +2.");
  });

  it("says one point in the singular", () => {
    expect(moveSummary([spent(1), placed("pl")], "lio", country)).toBe("SAE played for 1 point: Poland +1.");
  });

  it("says whose loss it is when an intervention or a realignment takes the rival's influence", () => {
    const intervened: GameEvent = {
      kind: "intervened",
      visibility: "public",
      side: "sae",
      country: "pl",
      stability: 1,
      points: 3,
      draw: 2,
      result: 3,
      removed: 1,
      added: 2,
    };
    expect(moveSummary([spent(3), intervened], "lio", country)).toBe(
      "SAE played for 3 points: Poland +2, Poland (LIO -1).",
    );
    const realigned: GameEvent = {
      kind: "realigned",
      visibility: "public",
      side: "sae",
      country: "ua",
      totals: { lio: 1, sae: 4 },
      loser: "lio",
      removed: 2,
    };
    expect(moveSummary([spent(1), realigned], "lio", country)).toBe("SAE played for 1 point: Ukraine (LIO -2).");
  });

  it("names no card until the engine says which was played (#890), and keeps to short forms without points or countries", () => {
    expect(moveSummary([placed("pl")], "lio", country)).toBe("SAE's move: Poland +1.");
    expect(moveSummary([spent(2)], "lio", country)).toBe("SAE played for 2 points.");
    expect(moveSummary([{ kind: "playPassed", visibility: "public", side: "sae" }], "lio", country)).toBe(
      "SAE passed.",
    );
  });

  it("is nothing for a move that began with the viewer's own event, even when it ends on the rival's", () => {
    const own: GameEvent = { kind: "pointsSpent", visibility: "public", side: "lio", amount: 2 };
    expect(moveSummary([own, placed("pl")], "lio", country)).toBeNull();
  });

  it("still says SAE's move, to LIO, when it ends by showing LIO's hand (that side is whose hand, not who acted)", () => {
    const shown: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 };
    expect(moveSummary([spent(2), placed("pl"), shown], "lio", country)).toBe("SAE played for 2 points: Poland +1.");
  });

  it("still says SAE's move, to LIO, when the turn-end refill that ends it is LIO's draw", () => {
    const refill: GameEvent = { kind: "cardDrawnHidden", visibility: "public", side: "lio" };
    expect(moveSummary([spent(2), placed("pl"), refill], "lio", country)).toBe("SAE played for 2 points: Poland +1.");
  });

  it("adds up the points of a move that spends them twice", () => {
    expect(moveSummary([spent(2), placed("pl"), spent(1)], "lio", country)).toBe("SAE played for 3 points: Poland +1.");
  });

  it("is nothing for the viewer's own move, a spectator, a draw only, or no events", () => {
    expect(moveSummary([spent(2), placed("pl")], "sae", country)).toBeNull();
    expect(moveSummary([spent(2), placed("pl")], "spectator", country)).toBeNull();
    expect(moveSummary([{ kind: "cardDrawnHidden", visibility: "public", side: "sae" }], "lio", country)).toBeNull();
    expect(moveSummary([], "lio", country)).toBeNull();
  });
});
