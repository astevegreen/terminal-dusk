// The types of an era's event (#1106; eraEvents.ts): what happens by itself at the start of an era's first turn.
// types.ts re-exports them, so index.ts exports the same names.
import type { CardId, EraId, Step } from "./types.ts";

/**
 * An era's event: `effect` runs by itself when `era` starts. It is no card: it has no side, no ops and no flags, and
 * is never in a hand, a deck or `inPlay`. Its `id` is written as a card's is and no card has it, so a rule change or
 * an event it makes names it as their source as they name a card.
 */
export type EraEventDef = { readonly id: CardId; readonly era: EraId; readonly effect: Step[] };

/** `era`'s event starts: both hands are filled, and what `event` does comes next, before the turn's lead cards. */
export type EraEventStarted = { kind: "eraEventStarted"; visibility: "public"; era: EraId; event: CardId };
