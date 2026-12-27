// This turn's Credibility record (#1140; owner, 12 Dec 2026, #1105; docs/design/map-and-points.md, "Escalation":
// Credibility): who answered, who had a legal intervention target when it answered, who the game played for after
// the opening, and the highest Escalation the turn reached (escalation.ts raises it). credibility.ts reads it at the
// turn's end.
import { interveneTargets } from "./intervening.ts";
import { SIDES } from "./types.ts";
import type { GameState, Side } from "./types.ts";

/** `list` with `side` in it, in SIDES order. */
const withSide = (list: Side[], side: Side): Side[] => SIDES.filter((s) => s === side || list.includes(s));

/**
 * Notes that `side` is answering a decision in `state`, apply's working copy, before the answer takes effect: it has
 * answered this turn, it had a target if it may intervene somewhere now, and with `standIn` (the host answering for
 * it) after the opening, it is excused. With `coached` (the tutorial's coach left it no intervention to choose) a
 * target open now is not noted: it was no chance. Edits `state` in place. Does nothing in a game without the record.
 */
export function noteAnswer(state: GameState, side: Side, by: { standIn: boolean; coached: boolean }): void {
  const pub = state.public;
  const turn = pub.credibilityTurn;
  if (turn === undefined) return;
  if (!turn.answered.includes(side)) turn.answered = withSide(turn.answered, side);
  if (!by.coached && !turn.target.includes(side) && interveneTargets(pub, side).length > 0)
    turn.target = withSide(turn.target, side);
  if (by.standIn && pub.opening === undefined && !turn.excused.includes(side))
    turn.excused = withSide(turn.excused, side);
}
