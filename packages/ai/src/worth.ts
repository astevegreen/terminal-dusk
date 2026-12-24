// What a state is worth to a side past its board, for the answers Medium scores, the lead card's look (lead.ts) and
// Hard's playouts (rollout.ts): the end of the game, the score track and a crisis. The board alone is evaluate.ts's
// boardValue, which never counts the score, so each of these adds it exactly once.
import type { EventKind, GameEvent, PublicState, Side } from "@terminal-dusk/engine";
import { boardValue } from "./evaluate.ts";
import { crisisCost } from "./safety.ts";
import type { MediumWeights } from "./types.ts";

/** The value of winning or losing the game outright: past anything the board can be worth. */
export const GAME_END = 1000;

/**
 * What a crisis `side` causes costs on the board's scale, before its draw: half a game, more than any board swing, less
 * than a won or lost game (#910: interventions in battlegrounds make crises reachable by board-scale answers).
 */
export const CRISIS_ON_BOARD = GAME_END / 2;

/** What a finished game is worth to `side`: nothing for a draw, GAME_END for a win, -GAME_END for a loss. */
export function endValue(winner: Side | null, side: Side): number {
  if (winner === null) return 0;
  return winner === side ? GAME_END : -GAME_END;
}

/** How far the score track leans towards `side` (it runs from LIO's end, negative, to SAE's, positive). */
export function scoreLean(pub: PublicState, side: Side): number {
  const score = pub.score ?? 0;
  return side === "lio" ? 0 - score : score;
}

/** The turn's own count, once its last play is done: a score move from the first of these on is not an answer's. */
const TURN_END: ReadonlySet<EventKind> = new Set(["credibilityGap", "regionScored"]);

/**
 * How far the score track leans towards `side` after an answer given on `before`, counting only the moves in its
 * `events` that the answer made: what the turn's end moves (Credibility, the era's scoring) comes whichever answer is
 * given, and Medium's one-step look reaches it after some answers and not after others, so it would skew the choice.
 */
export function leanAfter(before: PublicState, events: readonly GameEvent[], side: Side): number {
  const end = events.findIndex((e) => TURN_END.has(e.kind));
  const own = end < 0 ? events : events.slice(0, end);
  const moved = own.reduce((sum, e) => sum + (e.kind === "scoreChanged" ? e.to - e.from : 0), 0);
  return scoreLean(before, side) + (side === "lio" ? 0 - moved : moved);
}

/** Where `pub` stands for `side`: its board (boardValue) plus the score track's lean to it, in region points. */
export const standingValue = (pub: PublicState, side: Side, weights: MediumWeights): number =>
  boardValue(pub, side, weights) + weights.region * scoreLean(pub, side);

/** The crises charged to `side` in `events`. */
export const crisesOf = (events: readonly GameEvent[], side: Side): number =>
  events.filter((e) => e.kind === "escalationCrisis" && e.side === side).length;

/**
 * What a crisis that already moved the score track costs `side` beyond that move, which leanAfter counts:
 * `weights.crisis` a point drawn, less the `weights.region` a point the track's own move is worth. All of it on a map
 * with no scoring, where nothing moves.
 */
export function crisisBeyondScore(pub: PublicState, side: Side, weights: MediumWeights): number {
  const counted = pub.score === undefined ? 0 : weights.region;
  return Math.max(0, weights.crisis - counted) * crisisCost(pub, side);
}
