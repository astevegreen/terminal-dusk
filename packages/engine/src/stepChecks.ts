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

/**
 * Why `step` itself (not the steps inside it) is malformed, or null: a number test's `value` and an
 * addToNumber's `amount` and an escalate's `by` must be whole numbers, and neither may be 0. A modifier must use a hook,
 * side, add, min and duration the engine knows (badModifier); a trigger a hook and duration, and a
 * reaction of at least one step (badTrigger). A discardFromHand names LIO or SAE and a whole `count`, 1 or more,
 * and a `chosenBy`, if any, of "owner" or "player". A drawContingency's `madeFor`, if any, is "lio" or "sae", on a
 * draw from the player's deck ("player") only. A spendPoints: badSpendPoints (spendLimit.ts).
 * An addInfluence or removeInfluence: badInfluence (influenceStep.ts). A moveScore: badMoveScore (moveScoreStep.ts).
 */
function badStep(step: Step): string | null {
  switch (step.op) {
    case "addToNumber":
      return Number.isInteger(step.amount) && step.amount !== 0
        ? null
        : "adds an amount that is not a non-zero whole number.";
    case "escalate":
      return Number.isInteger(step.by) && step.by !== 0
        ? null
        : "moves Escalation by an amount that is not a non-zero whole number.";
    case "if":
      return badCondition(step.cond);
    case "marker":
      if (step.lasting === undefined) return null;
      if (step.lasting !== true) return "has a marker whose lasting is not true (leave it out for a plain marker).";
      return typeof step.label === "string" && step.label.length > 0 ? null : "sets a lasting marker with no label.";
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
      if (step.madeFor === undefined) return null;
      if (step.side !== "player") {
        return `has a draw from LIO's or SAE's deck that says whom it is made for; only a draw from the deck of the side that played the card ("side": "player") does.`;
      }
      return step.madeFor === "lio" || step.madeFor === "sae"
        ? null
        : 'has a draw made for a side that is not "lio" or "sae".';
    case "discardFromHand":
      if (step.side !== "lio" && step.side !== "sae")
        return 'discards from the hand of a side that is not "lio" or "sae".';
      if (!Number.isInteger(step.count) || step.count < 1)
        return "discards a number of cards that is not a whole number, 1 or more.";
      return step.chosenBy === undefined || step.chosenBy === "owner" || step.chosenBy === "player"
        ? null
        : 'has a discard chosen by someone other than "owner" or "player" (leave chosenBy out for a random discard).';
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
    return cond.side === "lio" || cond.side === "sae" ? null : 'tests playedBy with a side that is not "lio" or "sae".';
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

/** Why the first malformed step in `steps`, at any depth, is malformed (badStep), or null. */
export const findBadStep = (steps: readonly Step[]): string | null => findInSteps(steps, badStep);
