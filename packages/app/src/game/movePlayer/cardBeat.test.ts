// The card being played (#891): which beats show their card large, for how long, and how the card is used in words.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import {
  beatLength,
  CARD_BEATS,
  cardShown,
  foldPoint,
  OPENING_BID_BEATS,
  OWN_RESULT_MS,
  showsCard,
  usedFor,
} from "./cardBeat.ts";
import { BEAT_MS, MOVE_SPEEDS } from "./moveSpeed.ts";

const played = (as: "event" | "points", side: "lio" | "sae" = "sae"): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side,
  card: "s3",
  as,
});
const spent = (amount: number, side: "lio" | "sae" = "sae"): GameEvent => ({
  kind: "pointsSpent",
  visibility: "public",
  side,
  amount,
});
const placed: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country: "pl", cost: 1 };

describe("which card shows large", () => {
  it("shows the rival's card at every speed that plays, and the viewer's own only at Slow", () => {
    for (const speed of MOVE_SPEEDS) expect(showsCard({ event: played("event"), own: false }, speed)).toBe(true);
    expect(showsCard({ event: played("event"), own: true }, "slow")).toBe(true);
    for (const speed of ["normal", "fast", "instant"] as const)
      expect(showsCard({ event: played("event"), own: true }, speed)).toBe(false);
  });

  it("shows nothing for an event that plays no card", () => {
    expect(showsCard({ event: placed, own: false }, "normal")).toBe(false);
    expect(cardShown({ event: placed, own: false, index: 0 }, [placed], "normal")).toBeNull();
  });
});

describe("how long the beat lasts", () => {
  it("holds a shown card for CARD_BEATS of a rival's beat, the viewer's own at Slow too", () => {
    expect(beatLength({ event: played("event"), own: false }, "normal")).toBe(BEAT_MS.normal * CARD_BEATS);
    expect(beatLength({ event: played("event"), own: true }, "slow")).toBe(BEAT_MS.slow * CARD_BEATS);
  });

  it("gives the viewer's own card, not shown, an ordinary own beat, and nothing at Instant", () => {
    expect(beatLength({ event: played("event"), own: true }, "normal")).toBe(BEAT_MS.fast);
    expect(beatLength({ event: played("event"), own: false }, "instant")).toBe(0);
  });

  it("holds the opening bid's reveal for OPENING_BID_BEATS, the viewer's own bid too, so it can be read (#1086)", () => {
    const bid: GameEvent = { kind: "openingBid", visibility: "public", lio: 5, sae: 1, winner: "lio" };
    expect(beatLength({ event: bid, own: false }, "normal")).toBe(BEAT_MS.normal * OPENING_BID_BEATS);
    expect(beatLength({ event: bid, own: true }, "normal")).toBeGreaterThanOrEqual(2000);
    expect(beatLength({ event: bid, own: true }, "instant")).toBe(0);
    expect(beatLength({ event: bid, own: true }, "fast")).toBe(BEAT_MS.fast);
  });

  it("holds the viewer's own results decided by a draw for about 2 seconds, and no other own move (owner, 23 Dec 2026)", () => {
    const results: GameEvent[] = [
      {
        kind: "intervened",
        visibility: "public",
        side: "lio",
        country: "pl",
        stability: 2,
        points: 4,
        draw: 3,
        result: 3,
        removed: 1,
        added: 2,
      },
      {
        kind: "realigned",
        visibility: "public",
        side: "lio",
        country: "pl",
        totals: { lio: 5, sae: 3 },
        loser: "sae",
        removed: 2,
      },
      {
        kind: "techRaceAttempted",
        visibility: "public",
        side: "lio",
        card: "l2",
        points: 1,
        cost: 1,
        draw: 4,
        bonus: 0,
        from: 0,
        to: -1,
        first: true,
      },
    ];
    expect(OWN_RESULT_MS).toBe(2000);
    for (const event of results) {
      for (const speed of ["slow", "normal"] as const)
        expect(beatLength({ event, own: true }, speed), `${event.kind} at ${speed}`).toBe(OWN_RESULT_MS);
      // Fast and Instant are the player's own choice of no hold, and a rival's result keeps its ordinary beat.
      expect(beatLength({ event, own: true }, "fast")).toBe(BEAT_MS.fast);
      expect(beatLength({ event, own: true }, "instant")).toBe(0);
      expect(beatLength({ event, own: false }, "normal")).toBe(BEAT_MS.normal);
    }
    expect(beatLength({ event: { ...placed, side: "lio" } as GameEvent, own: true }, "normal")).toBe(BEAT_MS.fast);
  });

  it("keeps a draw's longer beat and every other event's own", () => {
    const draw: GameEvent = { kind: "contingencyDrawn", visibility: "public", deck: "lio", value: 3 };
    expect(beatLength({ event: draw, own: false }, "normal")).toBe(BEAT_MS.normal * 2.5);
    expect(beatLength({ event: placed, own: false }, "normal")).toBe(BEAT_MS.normal);
  });
});

describe("what the shown card says", () => {
  it("adds up the points the side spent after the card, up to the next card played", () => {
    const events = [played("points"), spent(2), placed, spent(1), spent(5, "lio"), played("points"), spent(4)];
    expect(cardShown({ event: events[0]!, own: false, index: 0 }, events, "normal")).toEqual({
      side: "sae",
      card: "s3",
      as: "points",
      points: 3,
      own: false,
    });
  });

  it("says no points for an event, nor for points its frame does not spend yet", () => {
    expect(cardShown({ event: played("event"), own: false, index: 0 }, [played("event"), spent(2)], "normal")).toEqual({
      side: "sae",
      card: "s3",
      as: "event",
      points: null,
      own: false,
    });
    expect(
      cardShown({ event: played("points"), own: false, index: 0 }, [played("points")], "normal")?.points,
    ).toBeNull();
  });

  it("puts the use in words, and says 'for its points' as the log does when the frame does not say how many", () => {
    expect(usedFor({ as: "event", points: null })).toBe("for its event");
    expect(usedFor({ as: "points", points: 3 })).toBe("for 3 points");
    expect(usedFor({ as: "points", points: 1 })).toBe("for 1 point");
    expect(usedFor({ as: "points", points: null })).toBe("for its points");
  });

  it("marks the viewer's own play, so its face can show the hand's points", () => {
    expect(
      cardShown({ event: played("points", "lio"), own: true, index: 0 }, [played("points", "lio")], "slow")?.own,
    ).toBe(true);
  });
});

describe("foldPoint: where the large card folds to (agy on #955)", () => {
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

  it("is the middle of the card in play's tab when one shows, whatever the scale", () => {
    expect(foldPoint(box(10, 300, 100, 40), box(0, 340, 844, 50), 2)).toEqual({ x: 60, y: 320 });
  });

  it("is otherwise where the tab would be, above the bottom bar's left end, grown with --ui-px", () => {
    expect(foldPoint(undefined, box(0, 340, 844, 50), 1)).toEqual({ x: 56, y: 316 });
    expect(foldPoint(undefined, box(0, 1300, 2560, 140), 2)).toEqual({ x: 112, y: 1252 });
  });

  it("is none when neither shows", () => {
    expect(foldPoint(undefined, undefined, 1)).toBeUndefined();
  });
});
