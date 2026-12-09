// The chips for what lasts (#892; docs/proposals/visible-events.md, piece 7): one for each card whose change is in force,
// from the frame being drawn (its public modifiers and triggers), so a reload shows them too. What moves comes only from
// the beat playing now (Decision (architect) on #892): a triggerFired beat pulses its card's chip, a modifierEnded or
// triggerEnded beat fades it. The frame drawn while a beat plays is the one before it, so the card is still listed; a
// card the frame never listed (it began and ended inside one frame) gets a chip for that beat alone. After them, one
// chip for each lasting marker set (#920), which never ends: it names the marker and opens the card that set it
// (Decision (architect) on #920: the card comes from the first deck through the host), and it comes in, pulsing, on the
// beat of the marker event that sets it. Pure.
import type { CardId, GameEvent, PublicState } from "@terminal-dusk/engine";
import { firstDeckMarkerCard } from "@terminal-dusk/host/first-deck";

/** A chip: its card (none for a marker no known card sets), its lasting marker if it is one, and what its beat does. */
export type Chip = { card: CardId | undefined; marker?: string; beat: "pulse" | "fade" | null };

/** What each beat event does to its card's chip. */
const MOVES: Partial<Record<GameEvent["kind"], "pulse" | "fade">> = {
  triggerFired: "pulse",
  modifierEnded: "fade",
  triggerEnded: "fade",
};

/** What the chips are drawn from: the frame's lasting changes, and its lasting markers when it carries them. */
export type Lasting = Pick<PublicState, "modifiers" | "triggers"> & Partial<Pick<PublicState, "markers">>;

/**
 * The chips of `pub`: each card once, in the order its change was made, then each lasting marker in the order set;
 * `beat` is the event playing now, if any. `setBy` finds the card that sets a marker. `held` are the markers set by
 * earlier beats of this move, which the frame on screen (the one before the move) does not list yet: their chips stay.
 */
export function chipsOf(
  pub: Lasting,
  beat: GameEvent | undefined,
  setBy: (label: string) => CardId | undefined = firstDeckMarkerCard,
  held: readonly string[] = [],
): Chip[] {
  return [...cardChips(pub, beat), ...markerChips([...(pub.markers ?? []), ...held], beat, setBy)];
}

function cardChips(pub: Lasting, beat: GameEvent | undefined): Chip[] {
  const cards = [...pub.modifiers, ...pub.triggers].map((lasting) => lasting.source);
  const moves = beat === undefined ? undefined : MOVES[beat.kind];
  const source = beat !== undefined && "source" in beat ? beat.source : undefined;
  if (moves !== undefined && source !== undefined) cards.push(source);
  return [...new Set(cards)].map((card) => ({ card, beat: card === source && moves !== undefined ? moves : null }));
}

function markerChips(
  markers: readonly string[],
  beat: GameEvent | undefined,
  setBy: (label: string) => CardId | undefined,
): Chip[] {
  const setting = beat?.kind === "marker" && beat.lasting === true ? beat.label : undefined;
  const listed = [...new Set(markers)];
  const labels = setting === undefined || listed.includes(setting) ? listed : [...listed, setting];
  return labels.map((marker) => ({ card: setBy(marker), marker, beat: marker === setting ? "pulse" : null }));
}
