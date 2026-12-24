// The Medium tier's weights, as plain data (docs/architecture.md, Decision 8).
// STARTING VALUES for the arena to tune (tools/balance/README.md, "Tiers").
import type { MediumWeights } from "../types.ts";

export const MEDIUM_WEIGHTS: MediumWeights = {
  /** Same as Easy: points for each action point on the card an answer names. */
  ops: 1,
  rivalCard: 0,
  /** Far less noise than Easy: Medium rarely plays loosely. */
  noise: 0.2,
  /** Points on the era-end region scoring table are what the game is decided by. */
  region: 3,
  /** A country on the way to being controlled is worth a share of what controlling it is worth. */
  progress: 2,
  battleground: 1,
  later: 0.5,
  /** A closed region's influence can no longer be removed by interventions or realignments. */
  closed: 1,
  /** A crisis moves the score track by the draw against its causer: a loss to avoid at nearly any price. */
  crisis: 10,
  /** Small: only tips a close choice, and only when Medium's own hand is safe. */
  trap: 1,
  /** Each step of lead is a step nearer Quantum Computing's era score and wins an even track's tie-break. */
  tech: 1,
  /** A first-there +1 makes the next attempt likelier; it is used up by that attempt, whatever its result. */
  techBonus: 0.5,
  /** Networks and Orbit: +1 in each realignment the side starts. Small: realignments are a share of its plays. */
  techRealign: 0.5,
  /** AI: +1 to each intervention's result. Small, as for realignments. */
  techIntervene: 0.5,
  /** Hypersonics: one more card play every turn, worth about a card's points. */
  techExtraPlay: 2,
  /** Quantum Computing: the rival picks its opening card first, face up. Its era score counts as a region point. */
  techOpening: 0.5,
  /** Opening placements within this of the best are picked at random, so the opening varies between games (#1104). */
  openingSlack: 1,
  /**
   * A lead card is worth what its event does to the board, on the same scale as a placement (#1132): the rival's card
   * led costs what its event gives the rival, and one whose event is harmless costs nothing, so it may still be led.
   */
  lead: 1,
  /** A play is worth what it comes to, on the same scale as a placement (#1106). */
  events: 1,
  /**
   * What one more action point is worth on the board: the median over 61 pairs of a side's cards in the same position,
   * played for their points in the look (three first-deck games on the six-region map).
   */
  point: 6,
  /**
   * A credibility gap it heads for counts as 3 steps of the score track (#1151): the board's terms often outweigh one
   * step at Escalation 4. Picked by measurement on six-region (100 games a setting; avoidable gaps a game, Medium v
   * Medium then Hard v Hard; unaware 0.90 and 1.39): at 1, 0.62 Medium; at 2, 0.28 and 0.59; at 3, 0.22 and 0.40; at
   * 4, 0.16 and 0.20. Against Medium without it (120 games), 1 to 3 win 63 to 68 and 4 only 57: past 3 it gives up
   * too much board.
   */
  credibility: 3,
  /** The whole cost even while a later play could still cover the gap: at 0.5 (weight 2), 0.40, no stronger. */
  credibilityLater: 1,
};
