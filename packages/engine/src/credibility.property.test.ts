// Property test (#1068, #1140): in random games with Credibility on (random made-up tables), each side's count is
// exactly the points it spent on interventions this turn; at each turn end a side has a credibilityGap exactly when
// that count is below one requirement shared by both sides, read at the highest Escalation the turn reached, and the
// side is not excused (the host answered for it, or it had no intervention target at any of its answers); the gap
// tells the count, and the count starts again at 0.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { apply, credibilityRequired, isRegionClosed, legalAnswers } from "./index.ts";
import type { GameEvent, GameState, MapCredibility, MapScoring, Ruleset, Side } from "./index.ts";
import { makeSetup, sideCard, startGame, withCards } from "./test/game.ts";
import { testMap } from "./test/map.ts";
import { SIDES } from "./types.ts";

const SCORING: MapScoring = {
  track: { end: 30, start: 0 },
  regions: testMap().regions.map((r) => ({ region: r.id, present: 1, ahead: 2, all: 3 })),
};
const rs: Ruleset = withCards(...[2, 3, 4, 5, 6].flatMap((n) => [sideCard(`l${n}`, n - 1), sideCard(`s${n}`, n - 1)]));

/** A random valid table: up to three bands from 0, ascending, requirements falling, a gap of 1 to 3. */
const tables = fc
  .tuple(
    fc.uniqueArray(fc.integer({ min: 1, max: 6 }), { maxLength: 2 }),
    fc.array(fc.nat(4), { minLength: 3, maxLength: 3 }),
    fc.integer({ min: 1, max: 3 }),
  )
  .map(([edges, needs, gap]): MapCredibility => {
    const froms = [0, ...[...edges].sort((a, b) => a - b)];
    const required = [...needs].sort((a, b) => b - a);
    return { bands: froms.map((from, i) => ({ from, required: required[i]! })), gap };
  });

/** How many interventions, gaps and excused shortfalls the random games made, so the property is known to be exercised. */
const seen = { intervened: 0, gaps: 0, excusedStandIn: 0 };

type Step = { before: GameState; after: GameState; events: GameEvent[] };

/**
 * The test's own record of a turn (#1140): the highest Escalation it reached, the sides that answered, the sides that
 * could intervene somewhere at one of their answers, and the sides the host answered for (no opening on this map).
 */
type TurnRecord = { highest: number; answered: Set<Side>; target: Set<Side>; standIn: Set<Side> };
const freshRecord = (state: GameState): TurnRecord => ({
  highest: state.public.escalation ?? 0,
  answered: new Set(),
  target: new Set(),
  standIn: new Set(),
});

/** Whether `side` may intervene somewhere in `state`: the rival has influence in a country of an open region. */
function canIntervene(state: GameState, side: Side): boolean {
  const pub = state.public;
  const rival: Side = side === "lio" ? "sae" : "lio";
  const regionOf = new Map((pub.map?.countries ?? []).map((c) => [c.id, c.region]));
  return (pub.influence ?? []).some((e) => e[rival] > 0 && !isRegionClosed(pub, regionOf.get(e.country)!));
}

/**
 * At a turn end: one requirement, the band's at the highest Escalation the turn reached; each gap tells its side's
 * count; a side has a gap exactly when below it and not excused (played for by the host, or no target all turn).
 */
function checkTurnEnd(table: MapCredibility, spent: Record<Side, number>, rec: TurnRecord, { events }: Step): void {
  const gaps = events.filter((e) => e.kind === "credibilityGap");
  seen.gaps += gaps.length;
  for (const g of gaps) expect(g.spent).toBe(spent[g.side]);
  const required = credibilityRequired(table, rec.highest);
  for (const g of gaps) expect(g.required).toBe(required);
  for (const side of SIDES) {
    const excused = rec.standIn.has(side) || (rec.answered.has(side) && !rec.target.has(side));
    if (excused && spent[side] < required && rec.standIn.has(side)) seen.excusedStandIn += 1;
    expect(gaps.some((g) => g.side === side)).toBe(spent[side] < required && !excused);
  }
}

/** Whether `step` ended a turn: the turn moved on, or the game ended at a turn end (Escalation fell or a gap was told). */
const endedTurn = ({ before, after, events }: Step): boolean =>
  after.public.turn !== before.public.turn ||
  (after.public.status.kind === "over" &&
    events.some((e) => e.kind === "escalationChanged" || e.kind === "credibilityGap"));

/**
 * The open decision's legal answer at `pick` (modulo their number) applied to `state`, made by the host for the late
 * side when `standIn`; null when nothing is open. Notes the answer in `rec`.
 */
function step(state: GameState, pick: number, standIn: boolean, rec: TurnRecord): Step | null {
  const d = state.public.pending[0];
  if (state.public.status.kind !== "active" || d === undefined) return null;
  rec.answered.add(d.side);
  if (canIntervene(state, d.side)) rec.target.add(d.side);
  if (standIn) rec.standIn.add(d.side);
  const legal = legalAnswers(rs, state, d.side);
  const value = legal[pick % legal.length]!;
  const r = apply(rs, state, { decisionId: d.id, side: d.side, value, ...(standIn ? { standIn: true as const } : {}) });
  if (!r.ok) throw new Error(r.error.code);
  return { before: state, after: r.value.state, events: r.value.events };
}

/** Adds `events`' intervention points to `spent` and their Escalation levels to the turn's highest in `rec`. */
function noteEvents(events: GameEvent[], spent: Record<Side, number>, rec: TurnRecord): void {
  for (const e of events) {
    if (e.kind === "intervened") {
      spent[e.side] += e.points;
      seen.intervened += 1;
    }
    if (e.kind === "escalationChanged") rec.highest = Math.max(rec.highest, e.from, e.to);
  }
}

/** Plays `picks` as indexes into the open decision's legal answers, checking Credibility after each answer. */
function play(table: MapCredibility, picks: [number, boolean][]): void {
  const setup = { ...makeSetup(3, 2), firstEra: "era-1", map: { ...testMap(), scoring: SCORING, credibility: table } };
  let state: GameState = startGame(3, 2, rs, setup);
  let spent: Record<Side, number> = { lio: 0, sae: 0 };
  let rec = freshRecord(state);
  for (const [pick, standIn] of picks) {
    const done = step(state, pick, standIn, rec);
    if (done === null) return;
    noteEvents(done.events, spent, rec);
    const ended = endedTurn(done);
    if (ended) checkTurnEnd(table, spent, rec, done);
    state = done.after;
    if (ended) {
      spent = { lio: 0, sae: 0 };
      rec = freshRecord(state);
    }
    if (state.public.status.kind === "active") expect(state.public.credibility).toEqual(spent);
  }
}

describe("Credibility counts interventions only and judges each turn by one requirement (#1068, #1140)", () => {
  it("holds in random games with random tables, the host answering for a side now and then", () => {
    const answers = fc.array(fc.tuple(fc.nat(50), fc.boolean()), { minLength: 60, maxLength: 60 });
    // Mostly the players' own answers: a stand-in answer one time in eight.
    const mostlyOwn = answers.map((list) => list.map(([pick, b]): [number, boolean] => [pick, b && pick % 4 === 0]));
    fc.assert(
      fc.property(tables, mostlyOwn, (table, picks) => play(table, picks)),
      { numRuns: 60 },
    );
    expect(seen.intervened).toBeGreaterThan(0);
    expect(seen.gaps).toBeGreaterThan(0);
    expect(seen.excusedStandIn).toBeGreaterThan(0);
  });
});
