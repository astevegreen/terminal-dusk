// One step of the look at a play's event (eventLook.ts): an answer given by the real rules on Medium's own guess of
// what it cannot see, with each draw weighed over the numbers left in its deck (laterDraws.ts), and what the state it
// leaves is worth to the look's side. Sees only the state Medium guessed from its view.
import { apply, reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, Decision, DeckId, GameEvent, PublicState, Ruleset, Side } from "@terminal-dusk/engine";
import { gapsCost } from "./credibility.ts";
import { boardValue, otherSide } from "./evaluate.ts";
import { drawBranches, unfixedDraw } from "./laterDraws.ts";
import type { DrawBranch, Fixed } from "./laterDraws.ts";
import type { MediumWeights } from "./types.ts";
import { CRISIS_ON_BOARD, crisesOf, crisisBeyondScore, endValue, leanAfter, scoreLean } from "./worth.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
export type Guessed = ReturnType<typeof reconstruct>;

type Applied = ReturnType<typeof apply>;
/**
 * What the rules made of each answer tried on a state, and the ways each of its draws can go. The look prices a spend
 * to pick it and then plays the pick out from the same state, so it asks for the same steps again: states are never
 * edited (hard rule 5), so the first result stands. Kept for one look only.
 */
export type Known = WeakMap<Guessed, { applied: Map<string, Applied>; draws: Map<string, DrawBranch[]> }>;

export type Look = {
  ruleset: Ruleset;
  /** The side the look is for: every value is its own, so its rival's choices make it as low as they can. */
  side: Side;
  weights: MediumWeights;
  start: Guessed;
  /** Answers still allowed (eventLook.ts, MOST_TRIED). */
  left: number;
  /** What one firing of each reaction left in force is worth, by its source and steps; null while one is being run. */
  reactions: Map<string, number> | null;
  known: Known;
};
/** One way an answer can go: the state after it, what its score moves, crises and gaps are worth, and its chance. */
export type Outcome = { state: Guessed; charge: number; weight: number };

/** What the answer given on `before` did, by its `events`, that no board shows: its score moves, crises and gaps. */
function chargeOf(look: Look, before: PublicState, events: readonly GameEvent[], after: PublicState): number {
  const { side, weights } = look;
  const rival = otherSide(side);
  const own = crisesOf(events, side) * (CRISIS_ON_BOARD + crisisBeyondScore(before, side, weights));
  const theirs = crisesOf(events, rival) * crisisBeyondScore(before, rival, weights);
  const moved = leanAfter(before, events, side) - scoreLean(before, side);
  return weights.region * moved + theirs - own - gapsCost(events, after, side, weights);
}

/** What `look` knows of `state` so far (Known). */
function knownOf(look: Look, state: Guessed) {
  let known = look.known.get(state);
  if (known === undefined) {
    known = { applied: new Map(), draws: new Map() };
    look.known.set(state, known);
  }
  return known;
}

/** What the rules make of `value` as the answer to `decision` in `state`, worked out once a look. */
function appliedTo(look: Look, state: Guessed, decision: Decision, value: AnswerValue): Applied {
  const { applied } = knownOf(look, state);
  const key = `${decision.id} ${JSON.stringify(value)}`;
  let made = applied.get(key);
  if (made === undefined) {
    made = apply(look.ruleset, state, { decisionId: decision.id, side: decision.side, value });
    applied.set(key, made);
  }
  return made;
}

/** drawBranches, worked out once a look, so that each branch is the same state each time. */
function branchesOf(look: Look, state: Guessed, deck: DeckId, at: number): DrawBranch[] {
  const { draws } = knownOf(look, state);
  const key = `${deck} ${at}`;
  let made = draws.get(key);
  if (made === undefined) {
    made = drawBranches(state, deck, at);
    draws.set(key, made);
  }
  return made;
}

/**
 * The ways `value` can go as the answer to `decision`: with `weigh`, one for each number each draw can show; otherwise
 * the guess's own order decides. Empty when the engine refuses the answer.
 */
export function outcomes(
  look: Look,
  state: Guessed,
  decision: Decision,
  value: AnswerValue,
  weigh: boolean,
  fixed: Fixed = {},
): Outcome[] {
  look.left--;
  const applied = appliedTo(look, state, decision, value);
  if (!applied.ok) return [];
  const { state: next, events } = applied.value;
  const deck = weigh ? unfixedDraw(events, fixed) : null;
  if (deck === null) return [{ state: next, charge: chargeOf(look, state.public, events, next.public), weight: 1 }];
  const at = fixed[deck] ?? 0;
  const set = { ...fixed, [deck]: at + 1 };
  return branchesOf(look, state, deck, at).flatMap((b) =>
    outcomes(look, b.state, decision, value, weigh, set).map((o) => ({ ...o, weight: o.weight * b.weight })),
  );
}

/** What `state` is worth to the look's side as it stands: the game's end, or the board (the score is in `charge`). */
export function standing(look: Look, { public: pub }: Guessed): number {
  if (pub.status.kind === "over") return endValue(pub.status.winner, look.side);
  return boardValue(pub, look.side, look.weights);
}

/** The value of `value` on the spot, over its draws: what it does at once, the rest unlooked at. */
export function onTheSpot(look: Look, state: Guessed, decision: Decision, value: AnswerValue): number {
  const all = outcomes(look, state, decision, value, true);
  return all.reduce((sum, o) => sum + o.weight * (standing(look, o.state) + o.charge), 0);
}

/** The best of `values` for `decider`, and its place: the highest for the look's side, the lowest for its rival. */
export function bestFor(look: Look, decider: Side, values: readonly number[]): { value: number; at: number } {
  const sign = decider === look.side ? 1 : -1;
  let at = 0;
  for (let i = 1; i < values.length; i++) if (sign * values[i]! > sign * values[at]!) at = i;
  return { value: values[at] ?? 0, at };
}
