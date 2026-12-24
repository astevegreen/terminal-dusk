// What a whole state is worth to a side on the board's scale, for the answers Medium scores, the lead card's look
// (lead.ts), the look at a play's event (eventLook.ts) and Hard's playouts (rollout.ts): the end of the game, the score
// track and a crisis. The board alone is evaluate.ts's boardValue, which never counts the score, so each of these adds
// it exactly once.
import type { GameEvent, PublicState, Side } from "@terminal-dusk/engine";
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

/** Where `pub` stands for `side`: its board (boardValue) plus the score track's lean to it, in region points. */
export const standingValue = (pub: PublicState, side: Side, weights: MediumWeights): number =>
  boardValue(pub, side, weights) + weights.region * scoreLean(pub, side);

/** The crises charged to `side` in `events`. */
export const crisesOf = (events: readonly GameEvent[], side: Side): number =>
  events.filter((e) => e.kind === "escalationCrisis" && e.side === side).length;

/**
 * What a crisis that already moved the score track costs `side` beyond that move, which standingValue counts:
 * `weights.crisis` a point drawn, less the `weights.region` a point the track's own move is worth.
 */
export const crisisBeyondScore = (pub: PublicState, side: Side, weights: MediumWeights): number =>
  Math.max(0, weights.crisis - weights.region) * crisisCost(pub, side);
