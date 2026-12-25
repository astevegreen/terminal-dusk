// How a game ends at once, mid-turn: a win at the score track's end (scoring.ts, moveScore), a resignation or a
// time-out (apply.ts, applySystem). One function for all of them, so the final state is the same shape however the
// game ended (Decision (architect), #910 follow-up). The turn limit ends a game after endTurn has already ended
// every modifier and trigger (turn.ts), so it sets its status itself.
import { endAllModifiers } from "./modifiers.ts";
import { endAllTriggers } from "./triggers.ts";
import { SIDES } from "./types.ts";
import type { GameEvent, GameState, Side } from "./types.ts";

/**
 * Ends the game with `winner` (null: nobody) for `reason`: nothing is left pending, no program runs on, no
 * simultaneous pick waits, and no modifier or trigger stays in force, each ending with its modifierEnded or
 * triggerEnded event, modifiers first; an era's event stops where it is. `crisis` is the side whose crisis moved the
 * track to its end (escalation.ts). Edits `state`, apply's working copy, in place.
 */
export function endGame(
  state: GameState,
  winner: Side | null,
  reason: string,
  events: GameEvent[],
  crisis?: Side,
): void {
  const pub = state.public;
  pub.pending = [];
  pub.stack.length = 0; // In place: runStack's loop holds this same array, so it stops after the current step.
  delete pub.eraEvent;
  for (const side of SIDES) state.private[side].picks = [];
  // Nothing lasts past the game's end, as nothing lasts past its turn's end (#89, #90).
  endAllModifiers(state, events);
  endAllTriggers(state, events);
  pub.status = crisis === undefined ? { kind: "over", winner, reason } : { kind: "over", winner, reason, crisis };
}
