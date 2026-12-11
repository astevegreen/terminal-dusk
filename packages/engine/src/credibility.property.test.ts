// Property test (#1068): in random games with Credibility on (random made-up tables), each side's count is exactly
// the points it spent on interventions this turn; at each turn end a side has a credibilityGap exactly when that count
// is below one requirement shared by both sides, the gap tells the count, and the count starts again at 0.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { apply, legalAnswers } from "./index.ts";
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

/** How many interventions and gaps the random games made, so the property is known to have been exercised. */
const seen = { intervened: 0, gaps: 0 };

type Step = { before: GameState; after: GameState; events: GameEvent[] };

/** At a turn end: each gap tells its side's count; one requirement; a side has a gap exactly when below it. */
function checkTurnEnd(table: MapCredibility, spent: Record<Side, number>, { events }: Step): void {
  const gaps = events.filter((e) => e.kind === "credibilityGap");
  seen.gaps += gaps.length;
  for (const g of gaps) expect(g.spent).toBe(spent[g.side]);
  expect(new Set(gaps.map((g) => g.required)).size).toBeLessThanOrEqual(1);
  const required = gaps[0]?.required;
  for (const side of SIDES) {
    const had = gaps.some((g) => g.side === side);
    if (required !== undefined) expect(had).toBe(spent[side] < required);
    if (spent[side] >= table.bands[0]!.required) expect(had).toBe(false);
  }
}

/** Whether `step` ended a turn: the turn moved on, or the game ended at a turn end (Escalation fell or a gap was told). */
const endedTurn = ({ before, after, events }: Step): boolean =>
  after.public.turn !== before.public.turn ||
  (after.public.status.kind === "over" &&
    events.some((e) => e.kind === "escalationChanged" || e.kind === "credibilityGap"));

/** The open decision's legal answer at `pick` (modulo their number) applied to `state`, or null when nothing is open. */
function step(state: GameState, pick: number): Step | null {
  const d = state.public.pending[0];
  if (state.public.status.kind !== "active" || d === undefined) return null;
  const legal = legalAnswers(rs, state, d.side);
  const r = apply(rs, state, { decisionId: d.id, side: d.side, value: legal[pick % legal.length]! });
  if (!r.ok) throw new Error(r.error.code);
  return { before: state, after: r.value.state, events: r.value.events };
}

/** Plays `picks` as indexes into the open decision's legal answers, checking Credibility after each answer. */
function play(table: MapCredibility, picks: number[]): void {
  const setup = { ...makeSetup(3, 2), firstEra: "era-1", map: { ...testMap(), scoring: SCORING, credibility: table } };
  let state: GameState = startGame(3, 2, rs, setup);
  let spent: Record<Side, number> = { lio: 0, sae: 0 };
  for (const pick of picks) {
    const done = step(state, pick);
    if (done === null) return;
    for (const e of done.events) if (e.kind === "intervened") spent[e.side] += e.points;
    seen.intervened += done.events.filter((e) => e.kind === "intervened").length;
    const ended = endedTurn(done);
    if (ended) checkTurnEnd(table, spent, done);
    state = done.after;
    if (ended) spent = { lio: 0, sae: 0 };
    if (state.public.status.kind === "active") expect(state.public.credibility).toEqual(spent);
  }
}

describe("Credibility counts interventions only and judges each turn by one requirement (#1068)", () => {
  it("holds in random games with random tables", () => {
    fc.assert(
      fc.property(tables, fc.array(fc.nat(50), { minLength: 60, maxLength: 60 }), (table, picks) => play(table, picks)),
      { numRuns: 60 },
    );
    expect(seen.intervened).toBeGreaterThan(0);
    expect(seen.gaps).toBeGreaterThan(0);
  });
});
