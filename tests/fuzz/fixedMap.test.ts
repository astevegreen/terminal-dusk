// No step writes the fixed map (#1202). `apply` shares the map with its input instead of copying it, so the map must
// stay the one createGame built, untouched, for the whole game. playGame runs checkFixedMap after every answer of every
// fuzz suite; here it is shown to catch what it should, and run over random games of the shipped six-region setup.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { createGame, seedHash } from "@terminal-dusk/engine";
import type { GameState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { withSteps } from "./coverage.ts";
import { deepFreeze } from "./deepFreeze.ts";
import { checkFixedMap } from "./fixedMapChecks.ts";
import { gameCount, playGame, randomChooser } from "./play.ts";
import { seededRng } from "./random.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

// A hundredth of FUZZ_GAMES, at least 10: every other suite runs the check too, so this one only needs to show it holds
// on the shipped map, step by step.
const GAMES = Math.max(10, Math.floor(gameCount(process.env["FUZZ_GAMES"]) / 100));

/** A six-region game as createGame starts it, deep-frozen as the fuzz suite freezes every state. */
function started(seed: string): GameState {
  const { setup } = sixRegionMapConfig();
  const r = createGame(FIRST_DECK_RULESET, { ...setup, seedHash: seedHash(seed) }, seed);
  if (!r.ok) throw new Error(`createGame refused: ${r.error.code}`);
  return deepFreeze(r.value.state);
}

describe("the fixed map check", () => {
  it("passes a step that keeps the frozen map, and a game with no map", () => {
    const state = started("fixed-map-1");
    expect(() => checkFixedMap(state, { ...state, meta: { ...state.meta, seq: 1 } })).not.toThrow();
    const noMap = { ...state.public };
    delete noMap.map;
    const without = { ...state, public: noMap };
    expect(() => checkFixedMap(without, without)).not.toThrow();
  });

  it("fails a step that swaps in another map, even an equal one", () => {
    const state = started("fixed-map-2");
    const copied = deepFreeze(JSON.parse(JSON.stringify(state.public.map)) as NonNullable<typeof state.public.map>);
    expect(() => checkFixedMap(state, { ...state, public: { ...state.public, map: copied } })).toThrow(/replaced/);
  });

  it("fails a map that is not frozen, since a step could write it", () => {
    const state = started("fixed-map-3");
    const loose = JSON.parse(JSON.stringify(state)) as GameState;
    expect(() => checkFixedMap(loose, loose)).toThrow(/not frozen/);
  });

  it("makes a write to the map throw, so a step that wrote it fails its game", () => {
    const state = started("fixed-map-4");
    const country = state.public.map!.countries[0]!;
    expect(() => {
      (country as { stability: number }).stability = 9;
    }).toThrow(TypeError);
  });
});

describe("random six-region games", () => {
  it(
    `keep the map createGame built, the very same object, at every step of ${GAMES} games`,
    () => {
      let steps = 0;
      for (let game = 1; game <= GAMES; game++) {
        const rng = seededRng(game);
        const { setup } = sixRegionMapConfig();
        const seed = `fixed-map-${game}`;
        const label = `Fixed-map game ${game} (fixedMap.test.ts)`;
        const run = withSteps((watch) =>
          playGame(
            FIRST_DECK_RULESET,
            label,
            { ...setup, seedHash: seedHash(seed) },
            seed,
            randomChooser(FIRST_DECK_RULESET, rng),
            watch,
          ),
        );
        const first = run.steps[0]!.after.public.map;
        expect(first).toBeDefined();
        for (const step of run.steps) expect(step.after.public.map).toBe(first);
        expect(run.played.final.public.map).toBe(first);
        steps += run.steps.length;
      }
      expect(steps).toBeGreaterThan(GAMES * 10);
    },
    Math.max(60_000, GAMES * 2_000),
  );
});
