// One step of the look at a play's event (eventLook.ts): an answer given by the real rules on Medium's own guess of
// what it cannot see, with each draw weighed over the numbers left in its deck (laterDraws.ts), and what the state it
// leaves is worth to the look's side. Sees only the state Medium guessed from its view.
import { apply, reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, Decision, GameEvent, PublicState, Ruleset, Side } from "@terminal-dusk/engine";
import { gapsCost } from "./credibility.ts";
import { boardValue, otherSide } from "./evaluate.ts";
import { drawBranches, unfixedDraw } from "./laterDraws.ts";
import type { Fixed } from "./laterDraws.ts";
import type { MediumWeights } from "./types.ts";
import { CRISIS_ON_BOARD, crisesOf, crisisBeyondScore, endValue, leanAfter, scoreLean } from "./worth.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
export type Guessed = ReturnType<typeof reconstruct>;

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
  const applied = apply(look.ruleset, state, { decisionId: decision.id, side: decision.side, value });
  if (!applied.ok) return [];
  const { state: next, events } = applied.value;
  const deck = weigh ? unfixedDraw(events, fixed) : null;
  if (deck === null) return [{ state: next, charge: chargeOf(look, state.public, events, next.public), weight: 1 }];
  const at = fixed[deck] ?? 0;
  const set = { ...fixed, [deck]: at + 1 };
  return drawBranches(state, deck, at).flatMap((b) =>
    outcomes(look, b.state, decision, value, weigh, set).map((o) => ({ ...o, weight: o.weight * b.weight })),
  );
}

/** Whether the game's last play is being made: whatever is chosen in it, the end of the game follows. */
export const inLastPlay = (pub: PublicState): boolean =>
  pub.turn === pub.turns && pub.playsMade >= 2 * pub.playsPerTurn;

/**
 * What `state` is worth to the look's side as it stands: the board (the score is in `charge`), and the game's end once it
 * is over, so of two answers that both win the one with the better board ranks first.
 */
export function standing(look: Look, { public: pub }: Guessed): number {
  const end = pub.status.kind === "over" ? endValue(pub.status.winner, look.side) : 0;
  return end + boardValue(pub, look.side, look.weights);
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
