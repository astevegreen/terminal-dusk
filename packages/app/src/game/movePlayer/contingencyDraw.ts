// What a beat shows of the Contingency decks (#888, step 4 of #883; docs/proposals/visible-events.md, piece 5). While a
// move plays, the screen keeps the frame before it, so the three stacks on the hand strip count down from the events,
// one beat at a time: a `contingencyDrawn` takes one card of its number off its deck and turns that card over in the
// middle, and a `contingencyDeckReshuffled` gives the deck every card back. Nothing here compares two states (Decision
// 6); the public `contingency` of the held frame is folded with the events of the frame being played, as countryBeat.ts
// does for influence. What the draw decided is read from the event right after it (the event the draw was for).
import type { ContingencyDeck, DeckId, GameEvent } from "@terminal-dusk/engine";
import { worldDrawReason } from "../../eventPresentation.ts";

export type Decks = Record<DeckId, ContingencyDeck>;

/**
 * The draw turned over on a beat: its deck, its number and what it decided, in words, or null when no event says.
 * `why`: why it came from the World deck when its card named a side's deck (#923), or null for any other draw.
 */
export type DrawShown = { deck: DeckId; value: number; decided: string | null; why: string | null };

/** What the decks show on one beat. `reshuffled` is the deck a reshuffle beat shows on. */
export type ContingencyBeat = { decks: Decks; draw: DrawShown | null; reshuffled: DeckId | null };

/** A draw's beat lasts this many times another event's: its card turns, flies, shows its number, holds and lands. */
export const DRAW_BEATS = 2.5;

/** How long the beat of `event` lasts when another event's lasts `ms`. */
export const drawLength = (event: GameEvent, ms: number): number =>
  event.kind === "contingencyDrawn" ? ms * DRAW_BEATS : ms;

/** `numbers` without one card of `value` (nothing when it has none). */
function without(numbers: readonly number[], value: number): number[] {
  const at = numbers.indexOf(value);
  return at < 0 ? [...numbers] : [...numbers.slice(0, at), ...numbers.slice(at + 1)];
}

/**
 * `decks` once the events up to and including the one at `last` have played: each draw takes one card of its number
 * off its deck, each reshuffle gives it all its cards back. `decks` itself when none of them touches a deck.
 */
export function foldDecks(decks: Decks, events: readonly GameEvent[], last: number): Decks {
  let next = decks;
  for (const event of events.slice(0, last + 1)) {
    if (event.kind !== "contingencyDrawn" && event.kind !== "contingencyDeckReshuffled") continue;
    const deck = next[event.deck];
    const left = event.kind === "contingencyDrawn" ? without(deck.left, event.value) : [...deck.cards];
    next = { ...next, [event.deck]: { cards: deck.cards, left } };
  }
  return next;
}

/** The cards of `deck` drawn since its last shuffle: its cards that are not left, in ascending order. */
export function drawnPile(deck: ContingencyDeck): number[] {
  return deck.left.reduce((rest, value) => without(rest, value), [...deck.cards]).sort((a, b) => a - b);
}

/** What the event a draw was for decided, in words; null for an event that has no say in it, or a draw of another number. */
function decidedBy(event: GameEvent | undefined, value: number): string | null {
  if (event === undefined) return null;
  if (event.kind === "techRaceAttempted" && event.draw === value)
    return event.to === event.from ? "the attempt fails" : "the attempt succeeds";
  if (event.kind === "intervened" && event.draw === value)
    return event.result > 0 ? "the intervention succeeds" : "no change";
  return null;
}

/** The event after `index` that the draw at `index` was for: the first that is not a reshuffle or a redraw's notice. */
function usedBy(events: readonly GameEvent[], index: number): GameEvent | undefined {
  return events.slice(index + 1).find((e) => e.kind !== "contingencyDeckReshuffled" && e.kind !== "abilityRedraw");
}

/** What the decks show on the beat of `events[index]`, the decks being those of the frame before `events`. */
export function contingencyBeat(held: Decks, events: readonly GameEvent[], index: number): ContingencyBeat {
  const decks = foldDecks(held, events, index);
  const event = events[index];
  if (event?.kind === "contingencyDrawn") {
    const decided = decidedBy(usedBy(events, index), event.value);
    const why = worldDrawReason(event);
    return { decks, draw: { deck: event.deck, value: event.value, decided, why }, reshuffled: null };
  }
  return { decks, draw: null, reshuffled: event?.kind === "contingencyDeckReshuffled" ? event.deck : null };
}
