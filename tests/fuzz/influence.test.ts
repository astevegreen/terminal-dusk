// The map and influence in the fuzz games (R15): the influence check (influenceChecks.ts) catches what it should,
// and random games started with the content test map (TEST_MAP_SCENARIO) run it, with every other check, on
// every step.
import { scenarioSetup, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { createGame, isBattleground } from "@terminal-dusk/engine";
import type { GameState, PublicState, Setup } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { checkInfluence } from "./checks.ts";
import { withSteps } from "./coverage.ts";
import type { GameStep, StepWatcher } from "./coverage.ts";
import { mapGameCount, playGame, randomChooser, randomGame, ruleset } from "./play.ts";
import type { Played } from "./play.ts";
import { seededRng } from "./random.ts";
import { onTestMap } from "./testMap.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

// A fifth of FUZZ_GAMES (mapGameCount): these games run every check, the map's included, and take longer than engine.test.ts's.
const GAMES = mapGameCount(process.env["FUZZ_GAMES"]);

/** A fresh copy of the content test map, as a Setup's `map`. */
const testMap = (): NonNullable<Setup["map"]> => scenarioSetup(TEST_MAP_SCENARIO).map!;

/** Map game `game`: fuzz game `game`'s random setup with the content test map, played by the random chooser. */
function playMapGame(game: number, watch?: StepWatcher): Played {
  const rng = seededRng(game);
  const { setup, seed } = randomGame(rng, game);
  const label = `Map game ${game} (playMapGame(${game}) plays it again)`;
  return playGame(ruleset, label, onTestMap(setup), seed, randomChooser(ruleset, rng), watch);
}

/**
 * Follows Escalation through a game's steps: it starts at 2, each escalationChanged moves it from where it is, and
 * on the test map (no card or tech step raises it) every rise comes from an intervention in a battleground (#910):
 * one rise for each. Returns where it ends.
 */
function followEscalation(steps: readonly GameStep[]): number {
  let at = 2;
  let rises = 0;
  let battlegroundInterventions = 0;
  for (const { before, events } of steps) {
    for (const e of events) {
      if (e.kind === "intervened" && before !== null && isBattleground(before.public, e.country)) {
        battlegroundInterventions++;
      }
      if (e.kind !== "escalationChanged") continue;
      expect(e.from).toBe(at);
      if (e.to > e.from) rises++;
      at = e.to;
    }
  }
  expect(rises).toBe(battlegroundInterventions);
  return at;
}

/** The state createGame makes from fuzz game 1's setup, with the test map unless `withMap` is false. */
function started(withMap = true): { setup: Setup; state: GameState } {
  const { setup: base, seed } = randomGame(seededRng(1), 1);
  const setup = withMap ? onTestMap(base) : base;
  const r = createGame(ruleset, setup, seed);
  if (!r.ok) throw new Error(`createGame failed: ${r.error.code}`);
  return { setup, state: r.value.state };
}

const withPublic = (state: GameState, change: Partial<PublicState>): GameState => ({
  ...state,
  public: { ...state.public, ...change },
});

describe("the influence check", () => {
  it("passes a new game with the test map, and one without a map", () => {
    const withMap = started();
    expect(withMap.state.public.influence!.length).toBeGreaterThan(0);
    expect(() => checkInfluence(withMap.setup, withMap.state)).not.toThrow();
    const noMap = started(false);
    expect(() => checkInfluence(noMap.setup, noMap.state)).not.toThrow();
  });

  it("fails a negative count or one that is not a whole number", () => {
    const { setup, state } = started();
    for (const bad of [-1, 0.5, Number.NaN]) {
      const influence = state.public.influence!.map((e, i) => (i === 0 ? { ...e, sae: bad } : e));
      expect(() => checkInfluence(setup, withPublic(state, { influence }))).toThrow(/not a whole number 0 or more/);
    }
  });

  it("fails an influence list with a country missing, one twice, or out of the map's order", () => {
    const { setup, state } = started();
    const list = state.public.influence!;
    for (const influence of [list.slice(1), [...list, list[0]!], [...list].reverse()]) {
      expect(() => checkInfluence(setup, withPublic(state, { influence }))).toThrow(/one entry per map country/);
    }
  });

  it("fails an influence entry with an extra field", () => {
    const { setup, state } = started();
    const influence = state.public.influence!.map((e, i) => (i === 0 ? { ...e, extra: 1 } : e));
    expect(() => checkInfluence(setup, withPublic(state, { influence }))).toThrow(/has the fields/);
  });

  it("fails a map that has changed from the setup's", () => {
    const { setup, state } = started();
    const map = state.public.map!;
    const changed = { ...map, countries: map.countries.map((c, i) => (i === 0 ? { ...c, stability: 9 } : c)) };
    expect(() => checkInfluence(setup, withPublic(state, { map: changed }))).toThrow(/is not the setup's map/);
  });

  it("fails a closing order that is not the setup's closingOrder", () => {
    const { setup, state } = started();
    const map = state.public.map!;
    for (const closingOrder of [[...map.closingOrder].reverse(), map.closingOrder.slice(1), []]) {
      expect(() => checkInfluence(setup, withPublic(state, { map: { ...map, closingOrder } }))).toThrow(
        /closing order .* is not the setup's closingOrder/,
      );
    }
  });

  it("fails a game started without a map that has a map or an influence list", () => {
    const { setup, state } = started(false);
    const withMap = started();
    expect(() => checkInfluence(setup, withPublic(state, { map: withMap.state.public.map! }))).toThrow(/`map`/);
    expect(() => checkInfluence(setup, withPublic(state, { influence: [] }))).toThrow(/`influence`/);
    expect(() => checkInfluence(setup, withPublic(state, { era: "era-1" }))).toThrow(/`era`/);
  });

  it("fails a game with a map in another era than the setup's, or in an era the map has no list for", () => {
    const { setup, state } = started();
    expect(state.public.era).toBe("era-1");
    expect(() => checkInfluence(setup, withPublic(state, { era: "era-2" }))).toThrow(/in era era-2, not era-1/);
    const noLists = { ...setup, map: { ...setup.map!, battlegrounds: [] } };
    const map = { ...state.public.map!, battlegrounds: [] };
    expect(() => checkInfluence(noLists, withPublic(state, { map }))).toThrow(/no battleground list for .* era-1/);
  });
});

describe("random games with the content test map", () => {
  it(
    `plays ${GAMES} random games with TEST_MAP_SCENARIO's map to the end, and every check holds at every step`,
    () => {
      let finished = 0;
      let laterEra = 0;
      let battlegroundRises = 0;
      for (let game = 1; game <= GAMES; game++) {
        const { played, steps } = withSteps((watch) => playMapGame(game, watch));
        const { final, record } = played;
        if (final.public.era !== record.setup.firstEra) laterEra++;
        expect(final.public.influence!.map((e) => e.country)).toEqual(testMap().countries.map((c) => c.id));
        // Escalation starts at 2, falls by 1 at the end of every turn (R17a) and rises by 1 for each intervention in
        // a battleground (#910): the events account for every move, and for where it ends.
        expect(final.public.escalation).toBe(followEscalation(steps));
        if (steps.some((s) => s.events.some((e) => e.kind === "escalationChanged" && e.to > e.from))) {
          battlegroundRises++;
        }
        if (final.public.status.kind === "over") finished++;
      }
      expect(finished).toBe(GAMES);
      // Some games end in a later era, so the era check also runs after an era has entered.
      expect(laterEra).toBeGreaterThan(0);
      // Some games raise Escalation, so the rise is followed too.
      expect(battlegroundRises).toBeGreaterThan(0);
    },
    Math.max(120_000, GAMES * 300),
  );
});
