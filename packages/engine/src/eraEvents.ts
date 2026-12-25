// An era's event (#1106; docs/design/cards/overhaul-era-2.md, "The event that starts Era 2"): what happens by itself
// when an era starts, once its cards are in the draw pile and both hands are filled, before the lead cards. Nobody
// plays it, so its program has a source but no player. Which era has one is setup data (EraEntry); what it does is
// the ruleset's (eraEventChecks.ts). turn.ts runs it and clears `eraEvent` once everything it asked for is done.
import { runProgram } from "./stack.ts";
import type { Budget } from "./stack.ts";
import type { CardId, EngineError, GameEvent, GameState, Ruleset } from "./types.ts";

/** Tells everyone that the era event `id` starts, and runs it until it asks a side something or ends. */
export function startEraEvent(
  ruleset: Ruleset,
  state: GameState,
  id: CardId,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  const event = ruleset.eraEvents?.find((e) => e.id === id);
  if (event === undefined) {
    return { code: "invalidProgram", message: `The era's event ${id} is not in the ruleset.` };
  }
  // The answer that ended the last turn is still listed: an event that asks nothing would leave it there.
  state.public.pending = [];
  state.public.eraEvent = id;
  events.push({ kind: "eraEventStarted", visibility: "public", era: event.era, event: id });
  return runProgram(state, event.effect, events, budget, id);
}
