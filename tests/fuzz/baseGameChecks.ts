// The shipped base game's per-step checks: Credibility (credibilityChecks.ts, its one home) and the era-scoring cap
// (docs/design/map-and-points.md, "Scoring": one era scoring moves the track at most `maxMove` steps; #1096). Only
// what the design doc states is asserted: one era scoring leaves the track at most `maxMove` steps either way from
// where it stood when the scoring began; after each region it stands at that start plus the scoring's net worth so
// far, held to the cap (and to the track's ends); Quantum Computing's move after the regions stays within the cap
// too. Every region scores unless a track end stops the game. Crises and gaps are outside the scoring, so outside the
// cap.
import type { GameEvent } from "@terminal-dusk/engine";
import { expect } from "vitest";
import type { GameStep } from "./coverage.ts";
import { checkCredibility } from "./credibilityChecks.ts";
import type { CredibilitySeen } from "./credibilityChecks.ts";

/** What the checks saw across games, so a suite can prove random play reaches each rule. */
export type BaseGameSeen = CredibilitySeen & { scorings: number; capped: number };

export const noBaseGameSeen = (): BaseGameSeen => ({
  gaps: 0,
  bothShort: 0,
  excused: 0,
  standIns: 0,
  standInExcused: 0,
  scorings: 0,
  capped: 0,
});

const clamp = (n: number, limit: number): number => Math.max(-limit, Math.min(limit, n));

/** One era scoring's events, from its first region on: how many regions scored and whether the worth passed the cap. */
function walkScoring(scored: readonly GameEvent[], began: number, cap: number, end: number) {
  let track = began;
  let worth = 0;
  let regions = 0;
  let capped = false;
  let push = 0;
  for (let at = 0; at < scored.length; at++) {
    const e = scored[at]!;
    if (e.kind === "scoreChanged") {
      // Quantum Computing's move, after every region; nothing in the scoring moves the track after it.
      expect(Math.abs(e.to - began)).toBeLessThanOrEqual(cap);
      push = e.to - e.from;
      break;
    }
    if (e.kind !== "regionScored") continue;
    regions++;
    worth += e.sae - e.lio;
    capped ||= Math.abs(worth) > cap;
    const expected = clamp(began + clamp(worth, cap), end);
    // The track moves only when it must, so a move is told exactly when the capped worth puts it elsewhere.
    if (expected === track) continue;
    const next = scored[at + 1];
    if (next?.kind !== "scoreChanged") throw new Error(`region ${e.region} should move the track to ${expected}`);
    expect(next.to, `the track after region ${e.region}`).toBe(expected);
    track = next.to;
    at++;
  }
  return { regions, capped, worth, push };
}

/**
 * The scoring's scoringCapped event (#1096): none when a track end ended the game or the scoring ended within the cap;
 * else one, last of the scoring, with the cap and the whole worth (the regions' `worth` and Quantum Computing's push of
 * -1, 0 or 1) beyond the cap, and the track `cap` steps from where the scoring `began`, the worth's way.
 */
function checkCappedEvent(
  step: GameStep,
  scored: readonly GameEvent[],
  began: number,
  cap: number,
  worth: number,
  push: number,
) {
  const told = scored.filter((e) => e.kind === "scoringCapped");
  const status = step.after.public.status;
  if (status.kind === "over" && status.reason === "trackEnd") {
    expect(told).toEqual([]);
    return;
  }
  if (told.length === 0) {
    // Without the event, the scoring ended within the cap: the regions' worth and Quantum Computing's push (the move
    // after the regions, 0 when there was none) together are at most the cap. One push tells no move: regions worth
    // cap + 1 hold the track at the cap, and a push of 1 back brings the worth to the cap without moving it. So with no
    // push seen, the regions may be one past the cap; with a push seen, the sum is exact.
    expect(Math.abs(worth + push)).toBeLessThanOrEqual(push === 0 ? cap + 1 : cap);
    return;
  }
  expect(told).toHaveLength(1);
  const event = told[0]!;
  if (event.kind !== "scoringCapped") return;
  expect(event.cap).toBe(cap);
  expect(Math.abs(event.worth)).toBeGreaterThan(cap);
  expect(Math.abs(event.worth - worth)).toBeLessThanOrEqual(1);
  // The track where the scoring left it: its last move before the event, else where it began.
  const moved = scored.slice(0, scored.indexOf(event)).findLast((e) => e.kind === "scoreChanged");
  const track = moved?.kind === "scoreChanged" ? moved.to : began;
  expect(track).toBe(began + Math.sign(event.worth) * cap);
}

/** The era-scoring cap of one step; see the file's header. */
function checkCap(step: GameStep, seen: BaseGameSeen): void {
  const { after, events } = step;
  const scoring = after.public.map!.scoring!;
  const cap = scoring.maxMove;
  if (cap === undefined) throw new Error("the base game's map has no cap on an era scoring");
  const first = events.findIndex((e) => e.kind === "regionScored");
  if (first === -1) return;
  // The track where the scoring began: the last move before the first region, else the state before the step.
  const moved = events.slice(0, first).findLast((e) => e.kind === "scoreChanged");
  const began = moved?.kind === "scoreChanged" ? moved.to : step.before!.public.score!;
  const { regions, capped, worth, push } = walkScoring(events.slice(first), began, cap, scoring.track.end);
  checkCappedEvent(step, events.slice(first), began, cap, worth, push);
  seen.scorings++;
  if (capped) seen.capped++;
  // Every region scores, and Quantum Computing's move comes after them all, unless a track end stops the game.
  const status = after.public.status;
  if (!(status.kind === "over" && status.reason === "trackEnd")) expect(regions).toBe(scoring.regions.length);
}

/**
 * One step's Credibility and cap checks, for a game played on a map with both, on a step playGame has checked.
 */
export function checkBaseGameStep(step: GameStep, seen: BaseGameSeen): void {
  checkCredibility(step, seen);
  checkCap(step, seen);
}
