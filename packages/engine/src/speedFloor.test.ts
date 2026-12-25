// The engine speed floor (docs/architecture.md, Decision 8 and "Guardrails"): the AI simulates thousands of games,
// so `apply` and `legalAnswers` must stay fast. Whole fixed-seed games on the test map, each answer picked from the
// legal ones by the engine's own PRNG, stand in for Easy games (the engine may not import the AI or the real cards,
// hard rule 1; architect's decision on #1055). The test fails only when the best of several batches is below the
// floor, so a busy PC or a slow CI runner does not fail it.
import { describe, expect, it } from "vitest";
import { apply } from "./apply.ts";
import { createGame } from "./createGame.ts";
import { legalAnswers, pendingFor } from "./decisions.ts";
import { nextInt, seedRng } from "./rng.ts";
import type { RngState } from "./rng.ts";
import { seedHash } from "./sha256.ts";
import { SCORING } from "./test/credibility.ts";
import { mapSetup, testMap } from "./test/map.ts";
import { speedRuleset as ruleset } from "./test/speedCards.ts";
import { SIDES } from "./types.ts";
import type { GameState } from "./types.ts";

/**
 * The best batch's rate in games per second, the lowest of the measurements before #1055's speed-ups: ten runs on the
 * owner's PC while two other test runs shared it (10 Dec 2026) gave 458 to 1,637.
 */
const MEASURED_GAMES_PER_SEC = 450;
/** The slowest rate allowed: a quarter of the measurement, room for a CI runner and a busy PC. */
const FLOOR_GAMES_PER_SEC = Math.floor(MEASURED_GAMES_PER_SEC / 4);
const TURNS = 4;
const PLAYS_PER_TURN = 2;
const BATCHES = 5;
const GAMES_PER_BATCH = 100;
/** A game still going after this many answers is a rules loop, not a slow engine. */
const MAX_ANSWERS = 2_000;

/** Game `i`, played to its end: the answers given and the final state. */
export function playFixedGame(i: number, watch?: (state: GameState) => void): { answers: number; state: GameState } {
  const seed = `speed-${i}`;
  const setup = { ...mapSetup({ ...testMap(), scoring: SCORING }, TURNS, PLAYS_PER_TURN), seedHash: seedHash(seed) };
  const created = createGame(ruleset, setup, seed);
  if (!created.ok) throw new Error(`createGame failed: ${created.error.code}`);
  let state = created.value.state;
  let rng: RngState = seedRng(`chooser-${i}`);
  let answers = 0;
  while (state.public.status.kind !== "over") {
    const side = SIDES.find((s) => pendingFor(state, s) !== null);
    if (side === undefined) throw new Error(`game ${i}: not over, but nobody is asked anything`);
    if (answers >= MAX_ANSWERS) throw new Error(`game ${i}: still going after ${MAX_ANSWERS} answers`);
    const legal = legalAnswers(ruleset, state, side);
    const pick = nextInt(rng, legal.length);
    rng = pick.state;
    const decision = pendingFor(state, side)!;
    const out = apply(ruleset, state, { decisionId: decision.id, side, value: legal[pick.value]! });
    if (!out.ok) throw new Error(`game ${i}: a legal answer was refused (${out.error.code})`);
    state = out.value.state;
    watch?.(state);
    answers += 1;
  }
  return { answers, state };
}

/** The card whose event waits on a side to spend points now, or null. */
function eventSpendOf({ public: { stack } }: GameState): string | null {
  const frame = stack.at(-1);
  const step = frame?.steps[frame.next];
  if (frame?.kind !== "program" || step?.op !== "spendPoints" || step.cardPoints === true) return null;
  return frame.source ?? null;
}

/** The test runner's clock. Engine code has none (hard rule 1), so the engine's types do not declare one. */
const clock = (globalThis as unknown as { performance: { now(): number } }).performance;

/** Games per second over one batch of GAMES_PER_BATCH games. */
function batchRate(): number {
  const started = clock.now();
  for (let i = 0; i < GAMES_PER_BATCH; i++) playFixedGame(i);
  return (GAMES_PER_BATCH * 1000) / (clock.now() - started);
}

describe("engine speed floor", () => {
  it("the games run every step the speed cards carry", () => {
    const asked = new Set<string>();
    for (let i = 0; i < 20; i++) playFixedGame(i, (state) => asked.add(eventSpendOf(state) ?? "none"));
    expect([...asked].sort()).toEqual(["l2", "l3", "none", "s2", "s3"]);
  });

  it("plays the same fixed games to their end every time", () => {
    const first = playFixedGame(0);
    expect(first.state.public.status.kind).toBe("over");
    expect(first.answers).toBeGreaterThan(10);
    expect(playFixedGame(0)).toEqual(first);
  });

  it(`plays at least ${FLOOR_GAMES_PER_SEC} fixed-seed games a second (best of ${BATCHES} batches)`, () => {
    batchRate(); // warm-up: the first batch runs before the JIT has compiled the engine
    const rates = Array.from({ length: BATCHES }, batchRate);
    const best = Math.max(...rates);
    const measured = rates.map((r) => r.toFixed(0)).join(", ");
    expect(best, `the best of ${BATCHES} batches (${measured} games/s) is below the floor`).toBeGreaterThanOrEqual(
      FLOOR_GAMES_PER_SEC,
    );
  }, 30_000);
});
