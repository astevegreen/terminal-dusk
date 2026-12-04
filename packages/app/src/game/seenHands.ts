// The hands this player was shown (#886; docs/design/screen-layout.md, 3 Dec 2026, item 2), kept for the eye on the
// rival's hand count. Built only from the `handRevealed` events a frame carried to this viewer (the engine gives them to
// nobody else), where the log is built, so a card no event named is never in it. Pure: the sessions keep the list.
import type { CardId, EraId, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";

/** One hand shown to this player: whose, its cards in hand order, and when (the turn is null when no frame before
 *  this one marked it, as after a reload that brings every past event in one go). */
export type SeenHand = {
  seq: number;
  side: Side;
  cards: readonly CardId[];
  era: EraId | null;
  turn: number | null;
};

/**
 * `seen` with the hands `frame` shows to its viewer. `before` is the frame received just before (null: none), `era` the
 * era standing before this frame's events. A frame already counted (`seq` at or below the last) adds nothing.
 */
export function withSeenHands(
  seen: readonly SeenHand[],
  frame: Frame,
  before: Frame | null,
  era: EraId | null,
): readonly SeenHand[] {
  if (seen.length > 0 && frame.seq <= seen[seen.length - 1]!.seq) return seen;
  const turn = before !== null && frame.seq === before.seq + 1 ? before.view.public.turn : null;
  const added: SeenHand[] = [];
  let now = era;
  for (const event of frame.events) {
    if (event.kind === "eraStarted") now = event.era;
    if (event.kind === "handRevealed" && event.visibility === frame.viewer) {
      added.push({
        seq: frame.seq,
        side: event.side,
        cards: event.cards,
        era: now ?? frame.view.public.era ?? null,
        turn,
      });
    }
  }
  return added.length === 0 ? seen : [...seen, ...added];
}
