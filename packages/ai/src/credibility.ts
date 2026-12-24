// Medium's and Hard's Credibility (#1151; docs/design/map-and-points.md, "Escalation": Credibility and "When nothing
// is owed"). Each turn a side must spend the band's intervention points, read at the highest Escalation the turn
// reached, or the score track moves the data's `gap` towards its rival. A side that had no legal intervention target
// at any of its answers this turn, or that the game played for, owes nothing. Reads only the public state and the
// side's own hand, so it works on a view or a guessed state (hard rule 2).
import { credibilityRequired, pointsBonus } from "@terminal-dusk/engine";
import type { CardId, GameEvent, PublicState, Ruleset, Side } from "@terminal-dusk/engine";
import { playsLeft } from "./safety.ts";
import type { MediumWeights } from "./types.ts";

/**
 * The intervention points `side` is still short of this turn's requirement: the band's at the turn's highest
 * Escalation (Escalation now, if higher) less what it has spent. 0 when the map has no Credibility, or the side owes
 * nothing so far: the game played for it, or it has had no intervention target at any of its answers this turn. Unlike
 * the engine's count, a side that has not answered yet this turn owes nothing so far either: a state the AI scores
 * follows its own answer (which the record notes), and a rollout that reaches a new turn is not charged before anyone
 * has played in it.
 */
export function credibilityShort(pub: PublicState, side: Side): number {
  const credibility = pub.map?.credibility;
  const count = pub.credibility;
  const level = pub.escalation;
  if (credibility === undefined || count === undefined || level === undefined) return 0;
  const turn = pub.credibilityTurn;
  if (turn !== undefined && (turn.excused.includes(side) || !turn.target.includes(side))) return 0;
  const required = credibilityRequired(credibility, Math.max(turn?.highest ?? 0, level));
  return Math.max(0, required - count[side]);
}

/** What one credibility gap of `side`'s costs it on the board's scale: `credibility` times the track's move. */
export function gapCost(pub: PublicState, weights: MediumWeights): number {
  return (weights.credibility ?? 0) * weights.region * (pub.map?.credibility?.gap ?? 0);
}

/**
 * What `side`'s Credibility is expected to cost it on `pub`, with `hand` its cards: nothing when it owes nothing
 * (credibilityShort); a whole gap (gapCost) when it has no play left this turn, or no card in `hand` with the points
 * to cover what it is short; and `credibilityLater` times that when a later play could still cover it.
 */
export function credibilityRisk(
  ruleset: Ruleset,
  pub: PublicState,
  hand: readonly CardId[],
  side: Side,
  weights: MediumWeights,
): number {
  const short = credibilityShort(pub, side);
  if (short === 0) return 0;
  const cost = gapCost(pub, weights);
  if (playsLeft(pub, side) === 0) return cost;
  const bonus = pointsBonus(pub, side);
  const covers = hand.some((id) => (ruleset.cards.find((c) => c.id === id)?.ops ?? 0) + bonus >= short);
  return covers ? (weights.credibilityLater ?? 0) * cost : cost;
}

/**
 * What the credibility gaps `side` had in `events` cost it beyond the score they moved: the count at a turn's end just
 * happened, so the track in the state after `events` already holds each gap's move (worth.ts counts it). With that move
 * a gap costs gapCost in all, as much as one `side` is still heading for (credibilityRisk).
 */
export function gapsCost(events: readonly GameEvent[], pub: PublicState, side: Side, weights: MediumWeights): number {
  const gaps = events.filter((e) => e.kind === "credibilityGap" && e.side === side).length;
  if (gaps === 0) return 0;
  return gaps * Math.max(0, gapCost(pub, weights) - weights.region * (pub.map?.credibility?.gap ?? 0));
}
