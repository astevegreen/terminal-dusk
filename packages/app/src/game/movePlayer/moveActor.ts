// Who made a move (#892; Decision (architect) on #892): the side of the last event whose side is the one acting. The move
// queue uses it to tell one side's move from the next, the move summary to say whose move it was, and the log to start a
// group. The one rule for all of them: `actedBy`.
import type { GameEvent, Side, Viewer } from "@terminal-dusk/engine";

/**
 * The event kinds whose `side` is not who acted: a shown hand's `side` is whose hand it was, and a draw's is who drew,
 * which at turn end is the refill and no part of the move. Every other kind that has a side (points spent, influence,
 * realign, intervene, pass, tech race, an ability's redraw, ready or bonus, a crisis) names the acting side.
 */
const NOT_THE_ACTOR: ReadonlySet<GameEvent["kind"]> = new Set([
  "handRevealed",
  "handRevealedHidden",
  "cardDrawn",
  "cardDrawnHidden",
]);

/**
 * The side that acted in `event`, or undefined when it names none or names someone else (see NOT_THE_ACTOR). A discard's
 * `side` is the hand's owner, the victim of a random or rival-chosen one: its `by` is who acted.
 */
export const actedBy = (event: GameEvent): Side | undefined => {
  if (event.kind === "cardsDiscarded") return event.by;
  return "side" in event && !NOT_THE_ACTOR.has(event.kind) ? event.side : undefined;
};

/** The side that acted first in `events`: whose move they are, whatever they end on. */
export const firstActor = (events: readonly GameEvent[]): Side | undefined => {
  for (const event of events) {
    const side = actedBy(event);
    if (side !== undefined) return side;
  }
  return undefined;
};

/**
 * Whether the play going on after `events` is, or may be, the viewer's own, from whether it was before them. A card
 * says whose play it is; the lead cards' reveal ends the last play. A rival card the viewer plays has the rival acting
 * in the viewer's own play, which the events alone can't tell from the rival's move.
 */
export function ownPlayAfter(own: boolean, events: readonly GameEvent[], viewer: Viewer): boolean {
  let now = own;
  for (const event of events) {
    if (event.kind === "openingRevealed") now = false;
    if (event.kind === "cardPlayed") now = event.side === viewer;
  }
  return now;
}

export const actor = (events: readonly GameEvent[]): Side | undefined => {
  for (let i = events.length - 1; i >= 0; i--) {
    const side = actedBy(events[i]!);
    if (side !== undefined) return side;
  }
  return undefined;
};
