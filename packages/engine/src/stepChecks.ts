// The checks on an effect's steps, and the walks over them, shared by the checks on cards (cardChecks.ts) and on the
// eras' events (eraEventChecks.ts).
import { badInfluence } from "./influenceStep.ts";
import { badMoveScore } from "./moveScoreStep.ts";
import { badModifier } from "./modifiers.ts";
import { badSpendPoints } from "./spendLimit.ts";
import { badTrigger } from "./triggers.ts";
import type { Condition, Step } from "./types.ts";

/** Every step in `steps`, at any depth, each before the steps inside it. */
export const stepsIn = (steps: readonly Step[]): Step[] =>
  steps.flatMap((step) => [step, ...stepsIn(innerSteps(step))]);

/** The steps held inside `step`: an if's two branches, a forEach's or a trigger's `do`; none for the rest. */
export function innerSteps(step: Step): readonly Step[] {
  switch (step.op) {
    case "if":
      return [...step.then, ...(step.else ?? [])];
    case "forEach":
    case "trigger":
      return step.do;
    case "choose":
    case "marker":
    case "spendPoints":
    case "drawContingency":
    case "addToNumber":
    case "modifier":
    case "revealHand":
    case "discardFromHand":
    case "escalate":
    case "addInfluence":
    case "removeInfluence":
    case "moveScore":
      return [];
  }
}

type StepOf<Op extends Step["op"]> = Extract<Step, { op: Op }>;

/** Whether `side` is LIO or SAE: card data may hold anything here. */
const isSide = (side: unknown): boolean => side === "lio" || side === "sae";

/** Why `amount`, by which a step `does` something, is no change: it must be a whole number other than 0. */
const badChange = (amount: number, does: string): string | null =>
  Number.isInteger(amount) && amount !== 0 ? null : `${does} that is not a non-zero whole number.`;

/** Why a marker is malformed, or null: a lasting one needs a label. */
function badMarker({ lasting, label }: StepOf<"marker">): string | null {
  if (lasting === undefined) return null;
  if (lasting !== true) return "has a marker whose lasting is not true (leave it out for a plain marker).";
  return typeof label === "string" && label.length > 0 ? null : "sets a lasting marker with no label.";
}

/** Why a draw is malformed, or null: only one from the player's deck ("player") says whom it is made for. */
function badDraw({ side, madeFor }: StepOf<"drawContingency">): string | null {
  if (madeFor === undefined) return null;
  if (side !== "player") {
    return `has a draw from LIO's or SAE's deck that says whom it is made for; only a draw from the deck of the side that played the card ("side": "player") does.`;
  }
  return isSide(madeFor) ? null : 'has a draw made for a side that is not "lio" or "sae".';
}

/** Why a discard is malformed, or null: LIO's or SAE's hand, 1 card or more, picked by its owner, the player or chance. */
function badDiscard({ side, count, chosenBy }: StepOf<"discardFromHand">): string | null {
  if (!isSide(side)) return 'discards from the hand of a side that is not "lio" or "sae".';
  if (!Number.isInteger(count) || count < 1) return "discards a number of cards that is not a whole number, 1 or more.";
  return chosenBy === undefined || chosenBy === "owner" || chosenBy === "player"
    ? null
    : 'has a discard chosen by someone other than "owner" or "player" (leave chosenBy out for a random discard).';
}

/**
 * Why `step` itself (not the steps inside it) is malformed, or null: an addToNumber's `amount` and an escalate's `by`
 * must be whole numbers other than 0 (badChange); the other kinds of step have a check of their own, here or in the
 * file that runs them.
 */
function badStep(step: Step): string | null {
  switch (step.op) {
    case "addToNumber":
      return badChange(step.amount, "adds an amount");
    case "escalate":
      return badChange(step.by, "moves Escalation by an amount");
    case "if":
      return badCondition(step.cond);
    case "marker":
      return badMarker(step);
    case "modifier":
      return badModifier(step.mod, step.duration);
    case "trigger":
      return badTrigger(step);
    case "spendPoints":
      return badSpendPoints(step);
    case "addInfluence":
    case "removeInfluence":
      return badInfluence(step);
    case "moveScore":
      return badMoveScore(step);
    case "drawContingency":
      return badDraw(step);
    case "discardFromHand":
      return badDiscard(step);
    default:
      return null;
  }
}

/**
 * Why an if's condition is malformed, or null: a number test's value is whole, a `has` names a label, a
 * `playedBy` names LIO or SAE. Values only: unknown keys are the card schema's job.
 */
function badCondition(cond: Condition): string | null {
  if (cond.op === "playedBy") {
    return isSide(cond.side) ? null : 'tests playedBy with a side that is not "lio" or "sae".';
  }
  if (cond.op === "goesFirst") {
    return cond.side === "lio" || cond.side === "sae"
      ? null
      : 'tests goesFirst with a side that is not "lio" or "sae".';
  }
  if (cond.op === "has") {
    return typeof cond.marker === "string" && cond.marker.length > 0
      ? null
      : "tests has with a marker label that is empty or not text.";
  }
  return cond.op === "yes" || Number.isInteger(cond.value) ? null : "tests a number against a value that is not whole.";
}

/** What `test` says of the first step in `steps`, at any depth, that it says anything of, or null. */
export const findInSteps = (steps: readonly Step[], test: (step: Step) => string | null): string | null => {
  for (const step of steps) {
    const found = test(step) ?? findInSteps(innerSteps(step), test);
    if (found !== null) return found;
  }
  return null;
};

/** Why a card's effect may not hold `step` itself, or null: only an era's event asks which side goes first. */
export const eraEventOnly = (step: Step): string | null =>
  step.op === "if" && step.cond.op === "goesFirst"
    ? "tests which side goes first, which only an era's event may."
    : null;

/** Why the first malformed step in `steps`, at any depth, is malformed (badStep), or null. */
export const findBadStep = (steps: readonly Step[]): string | null => findInSteps(steps, badStep);
