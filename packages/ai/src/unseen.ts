// Which cards a side has not seen yet, and what a card does to Escalation. Reads only the view and the ruleset.
import type { CardDef, PlayerView, Ruleset, Side, Step } from "@terminal-dusk/engine";
import { otherSide } from "./evaluate.ts";
import { seenCards } from "./guess.ts";

/** The cards the viewer has not seen: not in its hand, in play, discarded, removed or among its own picks. */
export function unseenCards(ruleset: Ruleset, view: PlayerView): CardDef[] {
  const seen = seenCards(view);
  return ruleset.cards.filter((card) => !seen.has(card.id));
}

/** How far the steps move Escalation in the worst case: up (a raise) and down (a lower), both 0 or more. */
function escalationOfSteps(steps: readonly Step[]): { up: number; down: number } {
  let up = 0;
  let down = 0;
  for (const step of steps) {
    const inner = innerEscalation(step);
    if (step.op === "escalate") {
      if (step.by > 0) up += step.by;
      else down -= step.by;
    }
    up += inner.up;
    down += inner.down;
  }
  return { up, down };
}

/** How far the steps nested in `step` (an if's branches, a forEach's or a trigger's steps) move Escalation. */
function innerEscalation(step: Step): { up: number; down: number } {
  if (step.op === "if") return bigger(escalationOfSteps(step.then), escalationOfSteps(step.else ?? []));
  if (step.op === "forEach" || step.op === "trigger") return escalationOfSteps(step.do);
  return { up: 0, down: 0 };
}

const bigger = (a: { up: number; down: number }, b: { up: number; down: number }) => ({
  up: Math.max(a.up, b.up),
  down: Math.min(a.down, b.down),
});

/** What the card's event adds to Escalation at most (`up`) and takes off at least (`down`). */
export function escalationEffect(card: CardDef): { up: number; down: number } {
  return escalationOfSteps(card.effect);
}

/**
 * Walks `steps` with `spent` spends by `rival` already made: `spent` after them, and `before`, the most spends made
 * ahead of a raise of Escalation (-1 with no raise). An `if` takes its worse branch, a `forEach` body counts once, and
 * a trigger's steps run later, so they count for neither.
 */
function spendsOfSteps(steps: readonly Step[], rival: Side, spent: number): { spent: number; before: number } {
  let before = -1;
  for (const step of steps) {
    if (step.op === "spendPoints" && step.side === rival) spent++;
    else if (step.op === "escalate" && step.by > 0) before = Math.max(before, spent);
    else if (step.op === "if" || step.op === "forEach") {
      const branches = step.op === "if" ? [step.then, step.else ?? []] : [step.do];
      const walked = branches.map((branch) => spendsOfSteps(branch, rival, spent));
      before = Math.max(before, ...walked.map((w) => w.before));
      spent = Math.max(...walked.map((w) => w.spent));
    }
  }
  return { spent, before };
}

/**
 * How many times, at most, the rival of `player` (the side whose pick or play runs the card's event) spends points
 * in the event before it raises Escalation: 0 when it never does or the event raises nothing. Each spend is one
 * action (#316), so it can raise Escalation by at most 1, with an intervention in a battleground (#910).
 */
export function rivalSpendsBeforeRaise(card: CardDef, player: Side): number {
  return Math.max(0, spendsOfSteps(card.effect, otherSide(player), 0).before);
}
