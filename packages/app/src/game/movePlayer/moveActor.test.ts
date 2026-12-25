// Who acted (#892): a draw's or a shown hand's `side` is not the actor, so a move that ends with one is still its own side's.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { actedBy, actor, actorAt, firstActor, isMove, madeByCard } from "./moveActor.ts";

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

  it("is the side whose card changed influence, whoever's influence it is", () => {
    const lost: GameEvent = {
      kind: "influenceChanged",
      visibility: "public",
      side: "lio",
      country: "poland",
      change: -1,
      source: "s4",
      by: "sae",
    };
    expect(actedBy(lost)).toBe("sae");
    expect(actor([lost])).toBe("sae");
    // Nobody chose it: where someone acted, that says whose move it is, before it or after.
    const mine: GameEvent = { ...lost, source: "l4", by: "lio" };
    expect(actor([spent, mine])).toBe("sae");
    expect(firstActor([mine, spent])).toBe("sae");
    expect(actorAt([spent, mine], 1)).toBe("lio");
  });

  it("is the side whose card moved the score, and nobody for a scoring's, a crisis's or a Credibility gap's move", () => {
    const other: GameEvent = { kind: "scoreChanged", visibility: "public", from: 0, to: 1 };
    expect(actedBy(other)).toBeUndefined();
    expect(madeByCard(other)).toBe(false);
    expect(isMove(other)).toBe(false);
    const cards: GameEvent = { ...other, source: "l4", by: "lio" };
    expect(actedBy(cards)).toBe("lio");
    expect(isMove(cards)).toBe(true);
    // Nobody chose it, as with a change of influence.
    expect(actor([spent, cards])).toBe("sae");
    expect(firstActor([cards, spent])).toBe("sae");
    expect(actorAt([spent, cards], 1)).toBe("lio");
  });

  it("is nothing when only draws and hands name a side", () => {
    expect(actor([{ kind: "cardDrawnHidden", visibility: "public", side: "sae" }])).toBeUndefined();
  });
});
