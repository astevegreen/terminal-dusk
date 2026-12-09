// The summary line of the rival's move (#892), built from the move's events alone.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { moveSummary } from "./moveSummary.ts";

const NAMES: Record<string, string> = { pl: "Poland", ua: "Ukraine" };
const country = (id: string): string => NAMES[id] ?? id;
const CARDS: Record<string, string> = { s3: "Pipeline Deal", l2: "Open Markets" };
const names = { country, card: (id: string): string => CARDS[id] ?? id };
const card = (id: string, as: "event" | "points", side: "lio" | "sae" = "sae"): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side,
  card: id,
  as,
});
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
    expect(moveSummary(trail, "lio", names)).toBe("SAE played for 3 points: Poland +1, Ukraine +2.");
  });

  it("says one point in the singular", () => {
    expect(moveSummary([spent(1), placed("pl")], "lio", names)).toBe("SAE played for 1 point: Poland +1.");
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
    expect(moveSummary([spent(3), intervened], "lio", names)).toBe(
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
    expect(moveSummary([spent(1), realigned], "lio", names)).toBe("SAE played for 1 point: Ukraine (LIO -2).");
  });

  it("names the card played and its points (#891)", () => {
    expect(moveSummary([card("s3", "points"), spent(3), placed("pl")], "lio", names)).toBe(
      "SAE played Pipeline Deal for 3 points: Poland +1.",
    );
    expect(moveSummary([card("s3", "points"), spent(1)], "lio", names)).toBe("SAE played Pipeline Deal for 1 point.");
  });

  it("names the card played for its event, and says so even when the event spends points (#891)", () => {
    expect(moveSummary([card("s3", "event"), placed("pl"), placed("ua")], "lio", names)).toBe(
      "SAE played Pipeline Deal for its event: Poland +1, Ukraine +1.",
    );
    expect(moveSummary([card("s3", "event"), spent(2)], "lio", names)).toBe("SAE played Pipeline Deal for its event.");
  });

  it("names a card played for points before its frame spends them, and the first of two cards (#891)", () => {
    expect(moveSummary([card("s3", "points")], "lio", names)).toBe("SAE played Pipeline Deal for its points.");
    expect(moveSummary([card("s3", "points"), spent(2), card("l2", "event")], "lio", names)).toBe(
      "SAE played Pipeline Deal for 2 points.",
    );
  });

  it("is nothing when the viewer played the card, even when its event then acts for the rival (#891)", () => {
    expect(moveSummary([card("s3", "points", "lio"), placed("pl")], "lio", names)).toBeNull();
  });

  it("keeps to short forms without a card, points or countries", () => {
    expect(moveSummary([placed("pl")], "lio", names)).toBe("SAE's move: Poland +1.");
    expect(moveSummary([spent(2)], "lio", names)).toBe("SAE played for 2 points.");
    expect(moveSummary([{ kind: "playPassed", visibility: "public", side: "sae" }], "lio", names)).toBe("SAE passed.");
  });

  it("is nothing for a move that began with the viewer's own event, even when it ends on the rival's", () => {
    const own: GameEvent = { kind: "pointsSpent", visibility: "public", side: "lio", amount: 2 };
    expect(moveSummary([own, placed("pl")], "lio", names)).toBeNull();
  });

  it("still says SAE's move, to LIO, when it ends by showing LIO's hand (that side is whose hand, not who acted)", () => {
    const shown: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 };
    expect(moveSummary([spent(2), placed("pl"), shown], "lio", names)).toBe("SAE played for 2 points: Poland +1.");
  });

  it("still says SAE's move, to LIO, when the turn-end refill that ends it is LIO's draw", () => {
    const refill: GameEvent = { kind: "cardDrawnHidden", visibility: "public", side: "lio" };
    expect(moveSummary([spent(2), placed("pl"), refill], "lio", names)).toBe("SAE played for 2 points: Poland +1.");
  });

  it("adds up the points of a move that spends them twice", () => {
    expect(moveSummary([spent(2), placed("pl"), spent(1)], "lio", names)).toBe("SAE played for 3 points: Poland +1.");
  });

  it("is nothing for the viewer's own move, a spectator, a draw only, or no events", () => {
    expect(moveSummary([spent(2), placed("pl")], "sae", names)).toBeNull();
    expect(moveSummary([spent(2), placed("pl")], "spectator", names)).toBeNull();
    expect(moveSummary([{ kind: "cardDrawnHidden", visibility: "public", side: "sae" }], "lio", names)).toBeNull();
    expect(moveSummary([], "lio", names)).toBeNull();
  });
});
