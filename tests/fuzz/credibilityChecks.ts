// THE Credibility invariant of the fuzz suites (docs/design/map-and-points.md, "Escalation": Credibility; #1068,
// #1099; the excuses and the turn's highest Escalation: owner, 12 Dec 2026, #1105, built in #1140), checked on each
// step of a game played on a map with Credibility. When the Credibility rules change, this file is the one place to
// update. Only what the design doc states is asserted:
// - Only intervention points count towards Credibility: between turn ends each side's count grows by exactly the
//   points of its interventions.
// - The turn's record (the public `credibilityTurn`) follows the answers: a side that answers has answered; it had a
//   target when, in the state it answered from, the rival had influence in a country of a region Escalation has not
//   closed; a stand-in answer after the opening excuses it, and nothing excuses a side during the opening (the
//   stand-in's cover ends with it); the highest Escalation is the turn's start level or any level it moved through.
// - At a turn's end the requirement is read at the turn's highest Escalation. Each side short of it has one
//   credibility gap unless excused (played for after the opening, or no target at any of its answers that turn); any
//   other side has none. A side short but excused has instead one credibilityExcused event that says why. The gaps move the track `gap` towards the rival, by the difference when both are short,
//   stopping at the track's ends. Then the counts start again from 0 and the record starts afresh at Escalation as it
//   stands after its end-of-turn fall.
// One thing the doc leaves to the engine is not asserted: the order of the two gap events.
import { credibilityRequired, isRegionClosed } from "@terminal-dusk/engine";
import type { CredibilityTurn, GameEvent, GameState, MapCredibility, Side } from "@terminal-dusk/engine";
import { expect } from "vitest";
import type { GameStep } from "./coverage.ts";

/**
 * What the Credibility checks saw across games: gaps, turn ends with both sides short, excused shortfalls, the host's
 * stand-in answers, and shortfalls excused because the game played for the side.
 */
export type CredibilitySeen = {
  gaps: number;
  bothShort: number;
  excused: number;
  standIns: number;
  standInExcused: number;
};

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

/** Whether `side` may intervene somewhere in `state`: the rival has influence in a country of an open region. */
function hasTarget(state: GameState, side: Side): boolean {
  const pub = state.public;
  const rival: Side = side === "lio" ? "sae" : "lio";
  const regionOf = new Map((pub.map?.countries ?? []).map((c) => [c.id, c.region]));
  return (pub.influence ?? []).some((e) => e[rival] > 0 && !isRegionClosed(pub, regionOf.get(e.country)!));
}

const withSide = (list: readonly Side[], side: Side, add: boolean): Side[] =>
  SIDES.filter((s) => list.includes(s) || (add && s === side));

/**
 * The turn's record after `step`'s answer, from the record before it: the answering side added to `answered`, to
 * `target` when it could intervene in the state it answered from, to `excused` when the host answered for it after
 * the opening; `highest` raised to every Escalation level the step's events moved through.
 */
function recordAfter(step: Extract<GameStep, { before: GameState }>): CredibilityTurn {
  const { before, answer, events } = step;
  const was = before.public.credibilityTurn;
  if (was === undefined) throw new Error("the record is missing before an answer");
  const levels = events.flatMap((e) => (e.kind === "escalationChanged" ? [e.from, e.to] : []));
  const highest = Math.max(was.highest, ...levels);
  if (!("decisionId" in answer)) return { ...was, highest };
  const side = answer.side;
  return {
    highest,
    answered: withSide(was.answered, side, true),
    target: withSide(was.target, side, hasTarget(before, side)),
    excused: withSide(was.excused, side, answer.standIn === true && before.public.opening === undefined),
  };
}

/** Whether `record` excuses `side` from this turn's count. */
const isExcused = (record: CredibilityTurn, side: Side): boolean =>
  record.excused.includes(side) || (record.answered.includes(side) && !record.target.includes(side));

/**
 * Why `side`'s credibilityExcused events at a turn's end are wrong, or null: one when it was short but `excused`, its
 * reason standIn when the game played for it and noTarget otherwise, with what it spent and what was owed; else none.
 */
function excuseError(
  side: Side,
  excused: boolean,
  record: CredibilityTurn,
  spent: number,
  required: number,
  excuses: GameEvent[],
): string | null {
  const own = excuses.filter((e) => e.kind === "credibilityExcused" && e.side === side);
  if (own.length !== (excused ? 1 : 0))
    return `${side} has ${own.length} credibilityExcused events, excused ${excused}`;
  const event = own[0];
  if (event?.kind !== "credibilityExcused") return null;
  const reason = record.excused.includes(side) ? "standIn" : "noTarget";
  if (event.reason !== reason || event.spent !== spent || event.required !== required) {
    return `${side}'s excuse says ${event.reason}, ${event.spent} of ${event.required}, not ${reason}, ${spent} of ${required}`;
  }
  return null;
}

/** Why the gaps of a turn's end do not follow from the counts and the turn's record, or null when they do. */
function gapError(
  credibility: MapCredibility,
  record: CredibilityTurn,
  count: Record<Side, number>,
  gaps: GameEvent[],
  excuses: GameEvent[],
  seen: CredibilitySeen,
): string | null {
  const required = credibilityRequired(credibility, record.highest);
  for (const side of SIDES) {
    const short = count[side] < required;
    const excused = isExcused(record, side);
    if (short && excused) seen.excused++;
    if (short && record.excused.includes(side)) seen.standInExcused++;
    const why =
      excuseError(side, short && excused, record, count[side], required, excuses) ??
      sideGapError(side, short && !excused, excused, record.highest, count[side], required, gaps);
    if (why !== null) return why;
  }
  return null;
}

/** Why `side`'s credibilityGap events at a turn's end are wrong, or null: one when it `owes`, saying what it spent. */
function sideGapError(
  side: Side,
  owes: boolean,
  excused: boolean,
  highest: number,
  spent: number,
  required: number,
  gaps: GameEvent[],
): string | null {
  const own = gaps.filter((e) => e.kind === "credibilityGap" && e.side === side);
  if (own.length !== (owes ? 1 : 0)) {
    const why = excused ? " though excused" : "";
    return `${side} spent ${spent} of ${required} at highest Escalation ${highest}${why} but has ${own.length} gaps`;
  }
  const gap = own[0];
  if (gap?.kind === "credibilityGap" && (gap.spent !== spent || gap.required !== required)) {
    return `${side}'s gap says ${gap.spent} of ${gap.required}, not ${spent} of ${required}`;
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
  const excuses = events.filter((e) => e.kind === "credibilityExcused");
  if (step.answer !== null && "decisionId" in step.answer && step.answer.standIn === true) seen.standIns++;
  if (step.before === null) {
    expect(gaps).toEqual([]);
    expect(excuses).toEqual([]);
    expect(after.public.credibilityTurn).toEqual({
      highest: after.public.escalation,
      answered: [],
      target: [],
      excused: [],
    });
    return;
  }
  const record = recordAfter(step);
  if (!turnEnded(step)) {
    expect(gaps).toEqual([]);
    expect(excuses).toEqual([]);
    expect(after.public.credibility).toEqual(count);
    expect(after.public.credibilityTurn).toEqual(record);
    return;
  }
  const error = gapError(credibility, record, count, gaps, excuses, seen);
  if (error !== null) throw new Error(`Credibility at the turn's end: ${error}`);
  seen.gaps += gaps.length;
  if (gaps.length === 2) seen.bothShort++;
  checkGapMove(step, credibility.gap, gaps);
  if (after.public.status.kind !== "active") return;
  expect(after.public.credibility).toEqual({ lio: 0, sae: 0 });
  expect(after.public.credibilityTurn).toEqual({
    highest: openedAt(step),
    answered: [],
    target: [],
    excused: [],
  });
}

/**
 * The level the new turn opened at, after the end-of-turn fall. An era's event (#1106) may lower Escalation as the turn
 * opens, and a turn that only fell is read at the level it started from: the event's own change tells that level.
 */
function openedAt({ events, after }: GameStep): number | undefined {
  const at = events.findIndex((e) => e.kind === "eraEventStarted");
  const moved = at < 0 ? undefined : events.slice(at).find((e) => e.kind === "escalationChanged");
  return moved?.kind === "escalationChanged" ? Math.max(moved.from, moved.to) : after.public.escalation;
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
