// The Easy tier's weights, as plain data (docs/architecture.md, Decision 8).
// These are STARTING VALUES for the arena to tune; nothing here has been tested against real play yet.
import type { Weights } from "../types.ts";

export const EASY_WEIGHTS: Weights = {
  /** Points for each action point on the card an answer names. */
  ops: 1,
  /** Points for naming the rival's card; below zero would avoid them. */
  rivalCard: 0,
  /** The most random noise added to any answer's score. Large enough that Easy often plays loosely. */
  noise: 2,
  /**
   * Points for an intervention, times its chance of a result of 1 or more less an even chance: Easy prefers a target
   * it can beat (#1090). Tuned on six-region against Medium (100 games each way): Easy wins about 1 in 10 as LIO and
   * about 1 in 7 as SAE.
   */
  odds: 4,
  /** Points per point of board value a placement adds (evaluate.ts, with Medium's board weights): Easy masses influence. */
  place: 1,
  /** Never picks or plays a card into its own Escalation crisis while it has a safe answer (#1164, Decision 8). */
  avoidCrisis: true,
};

/**
 * The tutorial's gentler Easy (#1090, owner's yes 11 Dec 2026): the same opening and the same sensible interventions,
 * but its placements are by chance rather than by board value, so a learner is not out-massed.
 */
export const TUTORIAL_WEIGHTS: Weights = { ...EASY_WEIGHTS, place: 0 };
