// The moveScore step (#1106; docs/design/cards/deck-plan.md, "Notation used in the era files"): a card's event moves
// the score track 1 or 2 steps towards one side. It is the same move as any other (scoring.ts): it stops at the
// track's end, and reaching a side's end wins the game for that side at once, in the middle of a card too. In a game
// with no score track the step does nothing and the card goes on.
import { moveScore } from "./scoring.ts";
import type { MoveScoreStep } from "./scoringTypes.ts";
import type { EngineError, Frame, GameEvent, GameState } from "./types.ts";

/**
 * Runs the step for `program`, the running card's frame. A program with no card or no player is invalidProgram, in a
 * game with a score track or without: the event names both. Edits `state`, apply's working copy, in place; when the
 * move ends the game, the stack is empty afterwards.
 */
export function runMoveScore(
  state: GameState,
  step: MoveScoreStep,
  program: Extract<Frame, { kind: "program" }> | undefined,
  events: GameEvent[],
): EngineError | null {
  const { source, player: by } = program ?? {};
  if (source === undefined || by === undefined) {
    return { code: "invalidProgram", message: "The moveScore step needs its card and the side that played it." };
  }
  // The track runs from LIO's end, below 0, to SAE's, above it.
  const delta = step.towards === "lio" ? -step.by : step.by;
  moveScore(state, delta, events, { card: { source, by } });
  return null;
}

/** Why the step is malformed, or null: it names a side and moves 1 or 2 steps. Card data may hold anything here. */
export function badMoveScore({ towards, by }: MoveScoreStep): string | null {
  if (towards !== "lio" && towards !== "sae") return 'moves the score towards a side that is not "lio" or "sae".';
  return by === 1 || by === 2 ? null : "moves the score by a number of steps that is not 1 or 2.";
}
