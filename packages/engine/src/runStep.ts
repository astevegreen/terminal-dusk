// Running one step of the resolution stack (stack.ts): each step type goes to its own function, here or in the
// step's own file. A new step type gets its own file and one case in runStep.
import { notANumber, testCondition, unbound } from "./conditions.ts";
import { bonusSide, deckFor, drawWithBonus } from "./contingency.ts";
import { oneIsBest } from "./drawOutlook.ts";
import { newDecision, newGroup } from "./decisions.ts";
import { runDiscard } from "./discardChoice.ts";
import { runEscalate } from "./escalateStep.ts";
import { runInfluence } from "./influenceStep.ts";
import { runMoveScore } from "./moveScoreStep.ts";
import { revealHand } from "./knowledge.ts";
import { keepMarker } from "./markers.ts";
import { startModifier } from "./modifiers.ts";
import { runSpendPoints } from "./actionMenu.ts";
import { bind, findBinding, lookup, programFrame } from "./stackVars.ts";
import { setTrigger } from "./triggers.ts";
import type { EngineError, Frame, GameEvent, GameState, MarkerEvent, Side, Step } from "./types.ts";

const invalidProgram = (message: string): EngineError => ({ code: "invalidProgram", message });

/** What running one step did: ran on, paused at a choice, or found a broken program. */
export type StepOutcome = "ran" | "paused" | EngineError;
type StepOf<K extends Step["op"]> = Extract<Step, { op: K }>;

/** Runs one step of the top frame. */
export function runStep(state: GameState, frame: Frame, step: Step, events: GameEvent[]): StepOutcome {
  switch (step.op) {
    case "choose":
      state.public.pending =
        step.who === "both"
          ? newGroup(state.meta.seq, step.decision.kind)
          : [newDecision(state.meta.seq, step.who, step.decision.kind)];
      return "paused";
    case "marker":
      return runMarker(state, frame, step, events);
    case "if":
      return runIf(state, frame, step);
    case "forEach":
      runForEach(state.public.stack, frame, step);
      return "ran";
    case "spendPoints":
      return runSpendPoints(state, frame, step, events);
    case "modifier":
    case "trigger": {
      const { source, player, worldFor } = programFrame(state.public.stack) ?? {};
      if (source === undefined) return invalidProgram(`A ${step.op} step needs the card it runs for.`);
      if (step.op === "modifier") startModifier(state, source, step, events);
      else setTrigger(state, source, step, events, { player, worldFor });
      frame.next += 1;
      return "ran";
    }
    case "addToNumber":
      return runAddToNumber(state.public.stack, frame, step);
    case "drawContingency":
      return runDraw(state, frame, step, events);
    case "revealHand":
      revealHand(state, step.side, events);
      frame.next += 1;
      return "ran";
    case "discardFromHand":
      return runDiscard(state, frame, step, events, programFrame(state.public.stack)?.player);
    case "escalate": {
      const error = runEscalate(state, step, programFrame(state.public.stack)?.player, events);
      if (error !== null) return error;
      frame.next += 1;
      return "ran";
    }
    case "addInfluence":
    case "removeInfluence": {
      const error = runInfluence(state, step, programFrame(state.public.stack), events);
      if (error !== null) return error;
      frame.next += 1;
      return "ran";
    }
    case "moveScore": {
      const error = runMoveScore(state, step, programFrame(state.public.stack), events);
      if (error !== null) return error;
      frame.next += 1;
      return "ran";
    }
  }
}

/**
 * Emits a public marker event, with the named variable's value if the step names one. A lasting marker's
 * event says so, and its label (only the label) is kept in `markers`.
 */
function runMarker(state: GameState, frame: Frame, step: StepOf<"marker">, events: GameEvent[]): StepOutcome {
  const event: MarkerEvent = { kind: "marker", visibility: "public", label: step.label };
  if (step.var !== undefined) {
    const value = lookup(state.public.stack, step.var);
    if (value === undefined) return unbound(step.var);
    event.value = value;
  }
  if (step.lasting === true) {
    event.lasting = true;
    keepMarker(state, step.label);
  }
  events.push(event);
  frame.next += 1;
  return "ran";
}

/** Pushes the branch the condition picks, unless that branch is empty. */
function runIf(state: GameState, frame: Frame, step: StepOf<"if">): StepOutcome {
  const stack = state.public.stack;
  const yes = testCondition(state, step.cond, (name) => lookup(stack, name), programFrame(stack)?.player);
  if (typeof yes !== "boolean") return yes;
  frame.next += 1;
  const branch = yes ? step.then : (step.else ?? []);
  if (branch.length > 0) stack.push({ kind: "if", steps: branch, next: 0, vars: [] });
  return "ran";
}

/** A drawContingency step: the deck deckFor gives, with the step's bonuses, and the number bound when it names one. */
function runDraw(state: GameState, frame: Frame, step: StepOf<"drawContingency">, events: GameEvent[]): StepOutcome {
  const program = programFrame(state.public.stack);
  const deck = deckFor(step.side, program);
  if (deck === undefined) return invalidProgram("A draw from the player's deck needs the side that played the card.");
  // The step names a side's deck, never the World deck: a World draw here is one deckFor put in that deck's place.
  const insteadOf = deck === "world" ? program?.worldFor : undefined;
  // Asked only after a 1 with a redraw left: is a 1 the side's best result, given the steps after this draw?
  const stands = (side: Side) =>
    oneIsBest(state, side, deck, step.bind, frame.steps.slice(frame.next + 1), (name) =>
      lookup(state.public.stack, name),
    );
  const value = drawWithBonus(state, deck, bonusSide(step.side, program, step.madeFor), events, insteadOf, stands);
  if (step.bind !== undefined) bind(frame, step.bind, value);
  frame.next += 1;
  return "ran";
}

/** Adds the step's amount to the number bound to its variable, in the frame that holds the binding. */
function runAddToNumber(stack: Frame[], frame: Frame, step: StepOf<"addToNumber">): StepOutcome {
  const found = findBinding(stack, step.var);
  if (found === undefined) return unbound(step.var);
  if (typeof found.value !== "number") return notANumber(step.var, "addToNumber");
  found.value += step.amount;
  frame.next += 1;
  return "ran";
}

/** Pushes a loop frame with the first item bound, unless the list is empty. */
function runForEach(stack: Frame[], frame: Frame, step: StepOf<"forEach">): void {
  frame.next += 1;
  const first = step.over[0];
  if (first === undefined) return;
  stack.push({
    kind: "forEach",
    steps: step.do,
    next: 0,
    vars: [{ name: step.bind, value: first }],
    bind: step.bind,
    items: step.over,
    index: 0,
  });
}
