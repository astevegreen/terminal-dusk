// Who acted (#892): a draw's or a shown hand's `side` is not the actor, so a move that ends with one is still its own side's.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { actedBy, actor } from "./moveActor.ts";

const spent: GameEvent = { kind: "pointsSpent", visibility: "public", side: "sae", amount: 2 };

describe("actor", () => {
  it("is the side that acted, though the move ends by showing the other side's hand", () => {
    const shown: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 2 };
    expect(actor([spent, shown])).toBe("sae");
  });

  it("is the side that acted, though the move ends with the other side's refill draw", () => {
    const refill: GameEvent = { kind: "cardDrawnHidden", visibility: "public", side: "lio" };
    expect(actor([spent, refill])).toBe("sae");
    expect(actedBy(refill)).toBeUndefined();
  });

  it("is the side that made a discard (`by`), not the owner of the hand it came from", () => {
    const forced: GameEvent = { kind: "cardsDiscarded", visibility: "public", side: "lio", by: "sae", cards: ["a1"] };
    const own: GameEvent = { ...forced, side: "sae" };
    expect(actedBy(forced)).toBe("sae");
    expect(actor([spent, forced])).toBe("sae");
    expect(actor([forced])).toBe("sae");
    expect(actedBy(own)).toBe("sae");
  });

  it("is the side that acted, though the card it played changed the other side's influence", () => {
    const lost: GameEvent = {
      kind: "influenceChanged",
      visibility: "public",
      side: "lio",
      country: "poland",
      change: -1,
    };
    expect(actor([spent, lost])).toBe("sae");
    expect(actedBy(lost)).toBeUndefined();
  });

  it("is nothing when only draws and hands name a side", () => {
    expect(actor([{ kind: "cardDrawnHidden", visibility: "public", side: "sae" }])).toBeUndefined();
  });
});
