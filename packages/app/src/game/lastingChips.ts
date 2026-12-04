// The chips for what lasts (#892; docs/proposals/visible-events.md, piece 7): one for each card whose change is in force,
// from the frame being drawn (its public modifiers and triggers), so a reload shows them too. What moves comes only from
// the beat playing now (Decision (architect) on #892): a triggerFired beat pulses its card's chip, a modifierEnded or
// triggerEnded beat fades it. The frame drawn while a beat plays is the one before it, so the card is still listed; a
// card the frame never listed (it began and ended inside one frame) gets a chip for that beat alone. Pure.
import type { CardId, GameEvent, PublicState } from "@terminal-dusk/engine";

/** A chip: its card, and what its beat does to it, if anything. */
export type Chip = { card: CardId; beat: "pulse" | "fade" | null };

/** What each beat event does to its card's chip. */
const MOVES: Partial<Record<GameEvent["kind"], "pulse" | "fade">> = {
  triggerFired: "pulse",
  modifierEnded: "fade",
  triggerEnded: "fade",
};

/** The chips of `pub`, each card once, in the order its change was made; `beat` is the event playing now, if any. */
export function chipsOf(pub: Pick<PublicState, "modifiers" | "triggers">, beat: GameEvent | undefined): Chip[] {
  const cards = [...pub.modifiers, ...pub.triggers].map((lasting) => lasting.source);
  const moves = beat === undefined ? undefined : MOVES[beat.kind];
  const source = beat !== undefined && "source" in beat ? beat.source : undefined;
  if (moves !== undefined && source !== undefined) cards.push(source);
  return [...new Set(cards)].map((card) => ({ card, beat: card === source && moves !== undefined ? moves : null }));
}
