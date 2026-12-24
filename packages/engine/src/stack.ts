// The resolution stack: runs program steps until one needs a player's choice, records that as the
// pending decision (or, for both sides at once, a simultaneous pair) and stops. The answer resumes
// exactly where it stopped. A step budget per call (createGame or apply) stops runaway programs.
// Each step type runs in runStep.ts or a file of its own.
import { copyJson, copyState } from "./copy.ts";
import { resumeDiscard } from "./discardChoice.ts";
import { resumePoints } from "./actionMenu.ts";
import { runStep } from "./runStep.ts";
import { halfAnswered } from "./simultaneous.ts";
import type { Revealed } from "./simultaneous.ts";
import { bind } from "./stackVars.ts";
import { afterProgram } from "./triggers.ts";
import type {
  AnswerValue,
  CardId,
  EngineError,
  EngineErrorCode,
  Frame,
  GameEvent,
  GameState,
  Result,
  Ruleset,
  Side,
  Step,
  VarValue,
} from "./types.ts";

const DEFAULT_STEP_BUDGET = 10_000;

/**
 * The steps one call has run so far, and the most it may run: the ruleset's limit, else 10,000. Each
 * call makes a new one and shares it with everything it runs; it is never stored in the state.
 */
export type Budget = { used: number; limit: number };
export const newBudget = (ruleset: Ruleset): Budget => ({
  used: 0,
  limit: ruleset.limits?.stepBudget ?? DEFAULT_STEP_BUDGET,
});

const problem = (code: EngineErrorCode, message: string): EngineError => ({ code, message });

/**
 * Starts `steps` as a program and runs it until it pauses or ends. If it pauses, its choice replaces
 * the pending decisions. Internal: index.ts does not export it. Engine tests start programs with it;
 * real games start them from the turn structure (turn.ts), through runProgram. `source`, if given, is
 * the card the program runs for, `player` the side that played it and `worldFor` as in runProgram.
 */
export function startProgram(
  ruleset: Ruleset,
  state: GameState,
  steps: Step[],
  source?: CardId,
  player?: Side,
  worldFor?: Side,
): Result<{ state: GameState; events: GameEvent[] }> {
  if (ruleset.id !== state.meta.ruleset) {
    return { ok: false, error: problem("rulesetMismatch", "That ruleset is not the one this game started with.") };
  }
  if (state.public.status.kind === "over") return { ok: false, error: problem("gameOver", "The game is over.") };
  if (state.public.stack.length > 0) {
    return { ok: false, error: problem("notSupported", "A program is already running.") };
  }
  if (halfAnswered(state)) {
    return { ok: false, error: problem("notSupported", "A simultaneous choice is half answered.") };
  }
  const next = copyState(state);
  next.meta.seq += 1;
  const events: GameEvent[] = [];
  const error = runProgram(next, steps, events, newBudget(ruleset), source, player, worldFor);
  return error ? { ok: false, error } : { ok: true, value: { state: next, events } };
}

/**
 * Pushes `steps` as a new program and runs it until it pauses or ends. `source` is the card whose effect
 * or play it runs, if any, and `player` the side that picked or played it, given for a card's event.
 * `worldFor`, given when that card is the rival's, is its owner (contingency.ts, `deckFor`). The frame
 * records all three. Edits `state`, a working copy.
 */
export function runProgram(
  state: GameState,
  steps: Step[],
  events: GameEvent[],
  budget: Budget,
  source?: CardId,
  player?: Side,
  worldFor?: Side,
): EngineError | null {
  const frame: Frame = { kind: "program", steps: copyJson(steps), next: 0, vars: [] };
  if (source !== undefined) frame.source = source;
  if (player !== undefined) frame.player = player;
  if (worldFor !== undefined) frame.worldFor = worldFor;
  state.public.stack.push(frame);
  return runStack(state, events, budget);
}

/** What closed a paused `choose`: one side's answer, or both sides' answers to a simultaneous pair. */
export type Closing = { who: Side; value: AnswerValue } | { who: "both"; values: Revealed };

/**
 * Resumes a paused program once its `choose` is closed: binds the answer (for a pair, both answers
 * keyed by side), then runs on. A discard pick resumes its discardFromHand step (discardChoice.ts), and an
 * action picked, a placing or a realignment its spendPoints step, which may ask again (actionMenu.ts).
 * Edits `state`, a working copy, in place.
 */
export function resumeStack(
  state: GameState,
  closing: Closing,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  if (closing.who !== "both" && closing.value.kind === "discardCards") {
    return resumeDiscard(state, closing.value.cards, events, closing.who) ?? runStack(state, events, budget);
  }
  if (closing.who !== "both" && ["placeInfluence", "chooseAction", "realign"].includes(closing.value.kind)) {
    const error = resumePoints(state, closing.value, events);
    if (error !== null || state.public.pending.length > 0) return error;
    return runStack(state, events, budget);
  }
  const frame = state.public.stack.at(-1);
  const step = frame?.steps[frame.next];
  const value = boundValue(closing);
  const kind = closing.who === "both" ? closing.values.lio.kind : closing.value.kind;
  const matches = step?.op === "choose" && (step.who === "both") === (closing.who === "both");
  if (!frame || !matches || step.decision.kind !== kind || value === undefined) {
    return problem("invalidProgram", "The stack is not paused at a matching choice.");
  }
  bind(frame, step.bind, value);
  frame.next += 1;
  state.public.pending = [];
  return runStack(state, events, budget);
}

/**
 * Runs the top frame's steps until a `choose` pauses the stack or the stack is empty. Each step run
 * counts once against `budget`; going over returns stepBudgetExceeded. A finished program may fire the
 * cardPlayed hook, whose reactions then run on the same stack (triggers.ts).
 */
export function runStack(state: GameState, events: GameEvent[], budget: Budget): EngineError | null {
  const stack = state.public.stack;
  while (stack.length > 0) {
    const frame = stack.at(-1)!;
    const step = frame.steps[frame.next];
    if (step === undefined) {
      if (finishBlock(stack, frame)) afterProgram(state, frame, events);
      continue;
    }
    budget.used += 1;
    if (budget.used > budget.limit) {
      return problem("stepBudgetExceeded", `More than ${budget.limit} steps would run in one call.`);
    }
    const outcome = runStep(state, frame, step, events);
    if (outcome === "paused") return null;
    if (outcome !== "ran") return outcome;
  }
  return null;
}

/**
 * The value a closed `choose` binds: a yes/no; or, for a pair, both sides' yes/no or both picked cards,
 * keyed by side. Undefined when the answers don't fit the choice.
 */
function boundValue(closing: Closing): VarValue | undefined {
  if (closing.who !== "both") return closing.value.kind === "yesNo" ? closing.value.yes : undefined;
  const { lio, sae } = closing.values;
  if (lio.kind === "yesNo" && sae.kind === "yesNo") return { lio: lio.yes, sae: sae.yes };
  if (lio.kind === "chooseCard" && sae.kind === "chooseCard") return { lio: lio.card, sae: sae.card };
  return undefined;
}

/**
 * The top frame's steps are done: a forEach moves to its next item, any other frame is removed. True when
 * the frame left the stack.
 */
function finishBlock(stack: Frame[], frame: Frame): boolean {
  const nextItem = frame.kind === "forEach" ? frame.items[frame.index + 1] : undefined;
  if (frame.kind === "forEach" && nextItem !== undefined) {
    frame.index += 1;
    frame.next = 0;
    frame.vars = [{ name: frame.bind, value: nextItem }];
    return false;
  }
  stack.pop();
  return true;
}
