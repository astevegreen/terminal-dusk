// What a beat shows of the Contingency decks (#888, step 4 of #883): the decks' cards left once a frame's events have
// played up to a beat, which draw turns over on that beat, and what the draw decided. All of it comes from the events.
import type { ContingencyDeck, DeckId, GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { contingencyBeat, drawLength, drawnPile, foldDecks } from "./contingencyDraw.ts";

const decks = (): Record<DeckId, ContingencyDeck> => ({
  lio: { cards: [1, 2, 3, 4, 5, 6], left: [1, 2, 3, 4, 5, 6] },
  sae: { cards: [1, 2, 3, 4, 5, 6], left: [1, 2, 3, 4, 5, 6] },
  world: { cards: [1, 2, 3, 4, 5, 6], left: [2, 3, 4] },
});
const drawn = (deck: DeckId, value: number): GameEvent => ({
  kind: "contingencyDrawn",
  visibility: "public",
  deck,
  value,
});
const reshuffled = (deck: DeckId): GameEvent => ({ kind: "contingencyDeckReshuffled", visibility: "public", deck });
const tech = (draw: number, from: number, to: number): GameEvent => ({
  kind: "techRaceAttempted",
  visibility: "public",
  side: "lio",
  draw,
  points: 1,
  cost: 1,
  bonus: 0,
  from,
  to,
  first: false,
});

describe("foldDecks", () => {
  it("takes one card of the drawn number off the deck's cards left, up to the beat", () => {
    const events = [drawn("lio", 4), drawn("sae", 1)];
    expect(foldDecks(decks(), events, 0).lio.left).toEqual([1, 2, 3, 5, 6]);
    expect(foldDecks(decks(), events, 0).sae.left).toEqual([1, 2, 3, 4, 5, 6]);
    expect(foldDecks(decks(), events, 1).sae.left).toEqual([2, 3, 4, 5, 6]);
  });
  it("gives every card back on a reshuffle", () => {
    const events = [drawn("world", 3), reshuffled("world")];
    expect(foldDecks(decks(), events, 0).world.left).toEqual([2, 4]);
    expect(foldDecks(decks(), events, 1).world.left).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("returns the decks themselves when no event up to the beat touches them", () => {
    const held = decks();
    expect(foldDecks(held, [tech(3, 0, 1)], 0)).toBe(held);
  });
});

describe("drawnPile", () => {
  it("is the cards of the deck that are not left, in ascending order, repeated numbers counted", () => {
    expect(drawnPile({ cards: [1, 2, 3, 3, 5], left: [1, 3, 5] })).toEqual([2, 3]);
    expect(drawnPile({ cards: [1, 2, 3], left: [1, 2, 3] })).toEqual([]);
  });
});

describe("contingencyBeat", () => {
  it("names the draw of a contingencyDrawn beat, with what the next event decided", () => {
    const events = [drawn("lio", 4), tech(4, 0, 1)];
    const beat = contingencyBeat(decks(), events, 0);
    expect(beat.draw).toEqual({ deck: "lio", value: 4, decided: "the attempt succeeds" });
    expect(beat.decks.lio.left).toEqual([1, 2, 3, 5, 6]);
    expect(contingencyBeat(decks(), [drawn("lio", 2), tech(2, 0, 0)], 0).draw?.decided).toBe("the attempt fails");
  });
  it("gives no decision when the next event is not this draw's own", () => {
    expect(contingencyBeat(decks(), [drawn("lio", 4), tech(5, 0, 1)], 0).draw?.decided).toBeNull();
    expect(contingencyBeat(decks(), [drawn("lio", 4)], 0).draw?.decided).toBeNull();
  });
  it("says what an intervention decided when the draw was its own", () => {
    const intervened = (draw: number, result: number): GameEvent =>
      ({ kind: "intervened", visibility: "public", side: "lio", country: "e2", draw, result }) as unknown as GameEvent;
    expect(contingencyBeat(decks(), [drawn("lio", 3), intervened(3, 2)], 0).draw?.decided).toBe(
      "the intervention succeeds",
    );
    expect(contingencyBeat(decks(), [drawn("lio", 3), intervened(3, 0)], 0).draw?.decided).toBe("no change");
  });
  it("looks past a reshuffle to the event the draw was for", () => {
    const events = [drawn("sae", 3), reshuffled("sae"), tech(3, 1, 2)];
    expect(contingencyBeat(decks(), events, 0).draw?.decided).toBe("the attempt succeeds");
  });
  it("names the deck of a reshuffle beat, and no draw", () => {
    const beat = contingencyBeat(decks(), [drawn("sae", 3), reshuffled("sae")], 1);
    expect(beat.draw).toBeNull();
    expect(beat.reshuffled).toBe("sae");
  });
  it("shows nothing for other events", () => {
    const beat = contingencyBeat(decks(), [tech(3, 0, 1)], 0);
    expect(beat.draw).toBeNull();
    expect(beat.reshuffled).toBeNull();
  });
});

describe("drawLength", () => {
  it("makes a draw's beat longer than another event's, so its card can turn, show its number and land", () => {
    expect(drawLength(drawn("lio", 4), 700)).toBeGreaterThan(700);
    expect(drawLength(tech(1, 0, 1), 700)).toBe(700);
    expect(drawLength(drawn("lio", 4), 0)).toBe(0);
  });
});
