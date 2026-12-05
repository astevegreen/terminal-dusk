// The Contingency decks and events the deck tests share (#888): contingencyDraw.test.ts and contingencyDecks.dom.test.tsx.
import type { ContingencyDeck, DeckId, GameEvent, Side } from "@terminal-dusk/engine";

/** Three decks of 1 to 6; the world deck has drawn three cards. */
export const decks = (): Record<DeckId, ContingencyDeck> => ({
  lio: { cards: [1, 2, 3, 4, 5, 6], left: [1, 2, 3, 4, 5, 6] },
  sae: { cards: [1, 2, 3, 4, 5, 6], left: [1, 2, 3, 4, 5, 6] },
  world: { cards: [1, 2, 3, 4, 5, 6], left: [2, 3, 4] },
});
export const drawn = (deck: DeckId, value: number): GameEvent => ({
  kind: "contingencyDrawn",
  visibility: "public",
  deck,
  value,
});
/** A World deck draw in place of `insteadOf`'s deck: the other side played `insteadOf`'s card (#923). */
export const drawnInstead = (value: number, insteadOf: Side): GameEvent => ({
  kind: "contingencyDrawn",
  visibility: "public",
  deck: "world",
  value,
  insteadOf,
});
export const reshuffled = (deck: DeckId): GameEvent => ({
  kind: "contingencyDeckReshuffled",
  visibility: "public",
  deck,
});
/** A tech race attempt by `side` that drew `draw` and moved from `from` to `to`. */
export const tech = (draw: number, from: number, to: number, side: Side = "lio"): GameEvent => ({
  kind: "techRaceAttempted",
  visibility: "public",
  side,
  card: "c1",
  draw,
  points: 1,
  cost: 1,
  bonus: 0,
  from,
  to,
  first: false,
});
