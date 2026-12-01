// One pass per game for the suites that prove random play reaches a feature (#815): playGame hands each step it has
// checked to a watcher, and the suites count what the game reached from those steps, instead of replaying its record.
import type { Answer, GameEvent, GameState } from "@terminal-dusk/engine";

/**
 * One step of a game, as playGame played and checked it: the state before it, the answer and the events it gave, and
 * the state after. The first step is createGame's, with no state before it and no answer.
 */
export type GameStep =
  | { before: null; answer: null; events: readonly GameEvent[]; after: GameState }
  | { before: GameState; answer: Answer; events: readonly GameEvent[]; after: GameState };

/** Receives each step of a game once playGame has checked it. */
export type StepWatcher = (step: GameStep) => void;

/**
 * Plays one game with `play`, keeping each step it checked. The counting runs on the kept steps after the game has
 * passed every check, so a counter's own failure is reported as itself, not as a failure of the game.
 */
export function withSteps<T>(play: (watch: StepWatcher) => T): { played: T; steps: GameStep[] } {
  const steps: GameStep[] = [];
  const played = play((step) => steps.push(step));
  return { played, steps };
}

/** Every event of a game's kept steps, createGame's first: what eventsOf gives from replaying its record. */
export const eventsIn = (steps: readonly GameStep[]): GameEvent[] => steps.flatMap((step) => [...step.events]);

/** The kept steps that answered something, without createGame's. */
export function answeredSteps(steps: readonly GameStep[]): Extract<GameStep, { answer: Answer }>[] {
  return steps.filter((step): step is Extract<GameStep, { answer: Answer }> => step.answer !== null);
}
