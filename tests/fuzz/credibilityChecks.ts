// THE Credibility invariant of the fuzz suites (docs/design/map-and-points.md, "Escalation": Credibility; #1068,
// #1099), checked on each step of a game played on a map with Credibility. When the Credibility rules change (#1140:
// excused turns, the turn's highest Escalation), this file is the one place to update. Only what the design doc
// states today is asserted:
// - Only intervention points count towards Credibility: between turn ends each side's count grows by exactly the
//   points of its interventions.
// - At a turn's end each side short of its band's requirement, read at Escalation as it stands before it falls, has
//   one credibility gap; a side not short has none. The gaps move the track `gap` towards the rival, by the
//   difference when both are short, stopping at the track's ends. Then the counts start again from 0.
// One thing the doc leaves to the engine is not asserted: the order of the two gap events.
import { credibilityRequired } from "@terminal-dusk/engine";
import type { GameEvent, MapCredibility, Side } from "@terminal-dusk/engine";
import { expect } from "vitest";
import type { GameStep } from "./coverage.ts";

/** What the Credibility checks saw across games: gap events, and turn ends with both sides short. */
export type CredibilitySeen = { gaps: number; bothShort: number };

const SIDES: readonly Side[] = ["lio", "sae"];
const clamp = (n: number, limit: number): number => Math.max(-limit, Math.min(limit, n));

/** Whether this step ended a turn: the turn moved on, the last turn ended, a gap was counted or an era scored. */
function turnEnded(step: GameStep): boolean {
  const { after, events } = step;
  if (step.before !== null && after.public.turn > step.before.public.turn) return true;
  const status = after.public.status;
  if (status.kind === "over" && status.reason === "turnLimitReached") return true;
  return events.some((e) => e.kind === "credibilityGap" || e.kind === "regionScored");
}

/**
 * The Escalation levels the turn's end may have read before Escalation fell by 1. A game ended by a gap's move never
 * reaches the fall. A track at 0 after the fall stood at 0 or 1 before it, which the state cannot tell apart.
 */
function levelsAtTurnEnd(step: GameStep): number[] {
  const { after, events } = step;
  const now = after.public.escalation!;
  const status = after.public.status;
  const endedByGap =
    status.kind === "over" &&
    status.reason === "trackEnd" &&
    events.some((e) => e.kind === "credibilityGap") &&
    !events.some((e) => e.kind === "regionScored");
  if (endedByGap) return [now];
  return now === 0 ? [0, 1] : [now + 1];
}

/** Why the gaps of a turn's end do not follow from the counts at `level`, or null when they do. */
function gapError(
  credibility: MapCredibility,
  level: number,
  count: Record<Side, number>,
  gaps: GameEvent[],
): string | null {
  const required = credibilityRequired(credibility, level);
  for (const side of SIDES) {
    const own = gaps.filter((e) => e.kind === "credibilityGap" && e.side === side);
    const short = count[side] < required;
    if (own.length !== (short ? 1 : 0)) {
      return `${side} spent ${count[side]} of ${required} at Escalation ${level} but has ${own.length} gaps`;
    }
    const gap = own[0];
    if (gap?.kind === "credibilityGap" && (gap.spent !== count[side] || gap.required !== required)) {
      return `${side}'s gap says ${gap.spent} of ${gap.required}, not ${count[side]} of ${required}`;
    }
  }
  return null;
}

/** The Credibility checks of one step, on a map with Credibility; see the file's header. */
export function checkCredibility(step: GameStep, seen: CredibilitySeen): void {
  const { after, events } = step;
  const credibility = after.public.map?.credibility;
  if (credibility === undefined) throw new Error("the base game's map has no Credibility");
  const count = { ...(step.before?.public.credibility ?? { lio: 0, sae: 0 }) };
  for (const e of events) if (e.kind === "intervened") count[e.side] += e.points;
  const gaps = events.filter((e) => e.kind === "credibilityGap");
  if (!turnEnded(step)) {
    expect(gaps).toEqual([]);
    expect(after.public.credibility).toEqual(count);
    return;
  }
  const errors = levelsAtTurnEnd(step).map((level) => gapError(credibility, level, count, gaps));
  if (!errors.includes(null)) throw new Error(`Credibility at the turn's end: ${errors.join("; ")}`);
  seen.gaps += gaps.length;
  if (gaps.length === 2) seen.bothShort++;
  checkGapMove(step, credibility.gap, gaps);
  if (after.public.status.kind === "active") expect(after.public.credibility).toEqual({ lio: 0, sae: 0 });
}

/** The gaps' move: `gap` towards the rival for each, netted, stopping at the track's ends, told straight after them. */
function checkGapMove(step: GameStep, gap: number, gaps: GameEvent[]): void {
  if (gaps.length === 0) return;
  const { events, after } = step;
  const lastAt = events.lastIndexOf(gaps.at(-1)!);
  const firstAt = events.indexOf(gaps[0]!);
  expect(lastAt - firstAt + 1).toBe(gaps.length);
  const net = gaps.reduce((sum, e) => sum + (e.kind === "credibilityGap" && e.side === "lio" ? gap : -gap), 0);
  const next = events[lastAt + 1];
  if (net === 0) {
    expect(next?.kind).not.toBe("scoreChanged");
    return;
  }
  const end = after.public.map!.scoring!.track.end;
  if (next?.kind !== "scoreChanged") throw new Error(`the gaps' net move ${net} was not told after them`);
  expect(next.to).toBe(clamp(next.from + net, end));
}
