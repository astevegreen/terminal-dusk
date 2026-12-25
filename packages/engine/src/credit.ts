// Whose doing a card's own change is (influenceStep.ts, moveScoreStep.ts): the event it emits names the card and the side
// that picked or played it. An era's event (eraEvents.ts) is the one program nobody played.
import type { CardId, EngineError, Frame, GameState, Side, Step } from "./types.ts";

/** Whose doing a step's change is: its card and the side that played it, or an era's event, which nobody played. */
export type Credit = { source: CardId; by?: Side };

/**
 * The credit of the step `op` for `program`, the running program's frame, or invalidProgram: every program names its
 * card, and only the era's event now running may leave out the side that played it.
 */
export function creditFor(
  state: GameState,
  op: Step["op"],
  program: Extract<Frame, { kind: "program" }> | undefined,
): Credit | EngineError {
  const { source, player: by } = program ?? {};
  if (source !== undefined && by !== undefined) return { source, by };
  if (source !== undefined && source === state.public.eraEvent) return { source };
  return { code: "invalidProgram", message: `The ${op} step needs its card and the side that played it.` };
}
