// The look at what a play comes to (card overhaul, #1106): Medium runs a card play, or an answer inside an event, on by
// the real rules on its own guess of what it cannot see, up to the next card play, and values where that leaves it: the
// board, the score track, the changes left in force and the crises on the way. No step of a card is priced from a
// table, so a new kind of step counts as soon as the engine runs it. Each draw is weighed over the numbers left in its
// deck (laterDraws.ts), never read off the guess's order alone. Sees only the state Medium guessed from its view.
import { legalAnswers, pendingFor } from "@terminal-dusk/engine";
import type { AnswerValue, Decision, DecisionKind, Ruleset, Side } from "@terminal-dusk/engine";
import { credibilityRisk } from "./credibility.ts";
import { otherSide } from "./evaluate.ts";
import { possibleEventCrises } from "./eventRest.ts";
import { firingsToCome, modifiersValue, reactionState, START_REACTION } from "./lasting.ts";
import { placements, spend } from "./lookSpend.ts";
import { bestFor, onTheSpot, outcomes, standing } from "./lookState.ts";
import type { Guessed, Look } from "./lookState.ts";
import { crisisCost, forcedCrisis } from "./safety.ts";
import type { MediumWeights } from "./types.ts";
import { CRISIS_ON_BOARD } from "./worth.ts";

/** Decisions that come once a play is done: the next play, or the next turn's lead cards. */
const AFTER_PLAY: ReadonlySet<DecisionKind> = new Set(["playCardAs", "extraPlay", "chooseCard"]);
/** A draw is weighed over every number left while its path is likelier than this; past it the guess's order stands. */
const WEIGH_ABOVE = 0.2;
/** The most answers tried in the look at one answer: it then stops and is valued where it is. A count, never a clock. */
const MOST_TRIED = 600;

/** The answers to `decision` that the look compares by all that follows them; null for one it settles on the spot. */
function weighed(look: Look, state: Guessed, decision: Decision): AnswerValue[][] | null {
  if (decision.kind === "yesNo" || decision.kind === "rivalEventOrder") {
    return legalAnswers(look.ruleset, state, decision.side).map((answer) => [answer]);
  }
  if (decision.kind !== "chooseAction" || !("actions" in decision.options)) return null;
  if (!decision.options.actions.includes("techRace")) return null;
  // An attempt drops a rival card's event still to come, so it is compared by what follows too.
  const attempt: AnswerValue[] = [{ kind: "chooseAction", action: "techRace" }];
  const points = spend(look, state, decision);
  return points === null ? [attempt] : [points, attempt];
}

/** The answers the look gives to `decision` without comparing what follows them; null when it has none to give. */
function settledBy(look: Look, state: Guessed, decision: Decision): AnswerValue[] | null {
  if (decision.kind === "chooseAction") {
    return spend(look, state, decision) ?? legalAnswers(look.ruleset, state, decision.side).slice(-1);
  }
  if (decision.kind === "placeInfluence") return placements(look, state, decision).answers;
  if (decision.kind === "realign") return [{ kind: "realign", country: null }];
  // A discard: the look does not value a hand, so any set of cards is as good.
  return legalAnswers(look.ruleset, state, decision.side).slice(0, 1);
}

/**
 * What giving `answers`, one after another from `state` (all by `side`), comes to once the play is done. `charged`:
 * the crisis the rival may still bring in the event is already counted (rivalRaise).
 */
function valueOf(
  look: Look,
  state: Guessed,
  side: Side,
  answers: readonly AnswerValue[],
  weight: number,
  charged = false,
): number {
  const [first, ...rest] = answers;
  const decision = pendingFor(state, side);
  if (first === undefined || decision === null) return settle(look, state, weight, charged);
  const action = first.kind === "chooseAction" && (first.action === "intervene" || first.action === "techRace");
  // An action's own draw is weighed on the spot; what follows it is looked at once, after the draw the guess gives,
  // as it hardly depends on the number. A draw a card makes decides what follows, so each number is followed.
  const all = outcomes(look, state, decision, first, weight > WEIGH_ABOVE, action ? { [side]: 1 } : {});
  if (all.length === 0) return side === look.side ? -Infinity : Infinity;
  const after = all.reduce(
    (sum, o) => sum + o.weight * (o.charge + valueOf(look, o.state, side, rest, weight * o.weight, charged)),
    0,
  );
  if (!action) return after;
  const guessed = all.reduce((sum, o) => sum + o.weight * (o.charge + standing(look, o.state)), 0);
  return after - guessed + onTheSpot(look, state, decision, first);
}

/** What `state` comes to for the look's side once the play in progress is done, both sides choosing well inside it. */
function settle(look: Look, state: Guessed, weight: number, charged: boolean): number {
  const decision = state.public.pending[0];
  const over = state.public.status.kind === "over";
  if (over || decision === undefined || AFTER_PLAY.has(decision.kind) || look.left <= 0) return endOfPlay(look, state);
  if (decision.simultaneousGroup !== undefined) {
    const { values, reply } = pairValues(look, state, weight);
    return bestFor(
      look,
      look.side,
      values.map((row) => row[reply]!),
    ).value;
  }
  const options = weighed(look, state, decision);
  if (options !== null) {
    const values = options.map((answers) => valueOf(look, state, decision.side, answers, weight, charged));
    return bestFor(look, decision.side, values).value;
  }
  const answers = settledBy(look, state, decision);
  if (answers === null || answers.length === 0) return endOfPlay(look, state);
  const raise = charged ? 0 : rivalRaise(look, state);
  return valueOf(look, state, decision.side, answers, weight, charged || raise > 0) - raise;
}

/** What the crisis the rival may still choose to bring in the event in `state` costs, as afterValue charges it. */
function rivalRaise(look: Look, state: Guessed): number {
  if (possibleEventCrises(look.ruleset, state, look.side) === 0) return 0;
  return CRISIS_ON_BOARD / 2 + look.weights.crisis * crisisCost(state.public, look.side);
}

/**
 * Both sides' yes or no at once: each of the look's side's answers against each of the rival's, and the place of the
 * rival's reply, the one worst for the look's side on average, as the rival cannot see its answer.
 */
function pairValues(look: Look, state: Guessed, weight: number): { values: number[][]; reply: number } {
  const rival = otherSide(look.side);
  const theirs = legalAnswers(look.ruleset, state, rival);
  const values = legalAnswers(look.ruleset, state, look.side).map((mine) =>
    outcomes(look, state, pendingFor(state, look.side)!, mine, false).flatMap((o) =>
      theirs.map((reply) => valueOf(look, o.state, rival, [reply], weight)),
    ),
  );
  const totals = theirs.map((_, i) => values.reduce((sum, row) => sum + row[i]!, 0));
  return { values, reply: bestFor(look, rival, totals).at };
}

/**
 * What the state after a play is worth: the board (standing), the changes and reactions left in force,
 * and, while the same turn lasts, the credibility gap and the forced crisis its hand is heading for.
 */
function endOfPlay(look: Look, state: Guessed): number {
  const { ruleset, side, weights } = look;
  const pub = state.public;
  const now = standing(look, state);
  if (pub.status.kind === "over" || look.reactions === null) return now;
  const lasting = modifiersValue(ruleset, state, side, weights) + reactionsValue(look, state);
  if (pub.turn !== look.start.public.turn) return now + lasting;
  const { hand } = state.private[side];
  const forced = forcedCrisis(ruleset, pub, hand, side) ? CRISIS_ON_BOARD + weights.crisis * crisisCost(pub, side) : 0;
  return now + lasting - credibilityRisk(ruleset, pub, hand, side, weights) - forced;
}

/** What the reactions still waiting are worth: one firing of each (its steps run by the rules), times those to come. */
function reactionsValue(look: Look, state: Guessed): number {
  const known = look.reactions;
  if (known === null) return 0;
  return state.public.triggers.reduce((sum, trigger) => {
    const times = firingsToCome(state, trigger);
    if (times === 0) return sum;
    const key = JSON.stringify([trigger.source, trigger.hook, trigger.player, trigger.do]);
    let one = known.get(key);
    if (one === undefined) {
      const run = reactionState(look.start, trigger, look.side);
      const inner: Look = { ...look, left: MOST_TRIED, reactions: null };
      one = run === null ? 0 : valueOf(inner, run, look.side, [START_REACTION], 1) - standing(look, look.start);
      known.set(key, one);
    }
    return sum + times * one;
  }, 0);
}

/**
 * The simultaneous yes/no `side` is asked, with the rival's half open again when the rival has already answered it in
 * secret: its answer is hidden, so the look weighs both. Any other state is given back unchanged.
 */
function withBothAsked(state: Guessed, mine: Decision): Guessed {
  const { simultaneousGroup: group } = mine;
  const { pending } = state.public;
  if (group === undefined || pending.some((d) => d !== mine && d.simultaneousGroup === group)) return state;
  const rival = otherSide(mine.side);
  const theirs: Decision = { ...mine, id: `d${group.slice(1)}-${rival}`, side: rival };
  return { ...state, public: { ...state.public, pending: [...pending, theirs] } };
}

/**
 * The look for `side` on `start`, its guessed state: a function from each of its legal answers to how much better (or,
 * below 0, worse) off the play leaves it than the board stands now, or null when it is not asked for a play or for a choice
 * inside an event, or the map has no scoring to value a board by.
 */
export function eventLook(
  ruleset: Ruleset,
  start: Guessed,
  side: Side,
  weights: MediumWeights,
): ((answer: AnswerValue) => number) | null {
  const decision = pendingFor(start, side);
  const looked: DecisionKind[] = ["playCardAs", "extraPlay", "yesNo", "rivalEventOrder"];
  if (decision === null || !looked.includes(decision.kind) || start.public.map?.scoring === undefined) return null;
  const reactions = new Map<string, number>();
  const fresh = (): Look => ({ ruleset, side, weights, start, left: MOST_TRIED, reactions });
  const before = standing(fresh(), start);
  if (decision.simultaneousGroup !== undefined) {
    const { values, reply } = pairValues(fresh(), withBothAsked(start, decision), 1);
    const legal = legalAnswers(ruleset, start, side);
    return (answer) => {
      const at = legal.findIndex((a) => a.kind === "yesNo" && answer.kind === "yesNo" && a.yes === answer.yes);
      return (values[at]?.[reply] ?? -Infinity) - before;
    };
  }
  return (answer) => valueOf(fresh(), start, side, [answer], 1) - before;
}
