// The opening before turn 1 in the fuzz games (#1073): random games on the content test map with a random opening
// (amount and both lists made up per game), played by the random chooser or with the Easy AI on one side, run every
// fuzz check on every step, the opening's included, and every game ends. The bid ends with the higher number's side
// choosing to place first or second (#1097), told once; the side it names places all its points first, then the
// other; every placement is in the placing side's own list.
import { scenarioSetup, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import type { GameEvent, MapOpening, Setup, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { withSteps } from "./coverage.ts";
import type { GameStep } from "./coverage.ts";
import { easyChooser, mapGameCount, playGame, randomChooser, randomGame, ruleset } from "./play.ts";
import type { Played } from "./play.ts";
import { seededRng, shuffled } from "./random.ts";
import type { Rng } from "./random.ts";
import { onTestMap } from "./testMap.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const GAMES = mapGameCount(process.env["FUZZ_GAMES"]);

const COUNTRIES = scenarioSetup(TEST_MAP_SCENARIO).map!.countries.map((c) => c.id);

/**
 * A random opening: 1 to 7 influence, and for each side 1 or more test map countries in a random order, no country on
 * both lists.
 */
function randomOpening(rng: Rng): MapOpening {
  const all = shuffled(rng, COUNTRIES);
  const lio = 1 + rng.int(all.length - 1);
  const sae = 1 + rng.int(all.length - lio);
  return { influence: 1 + rng.int(7), countries: { lio: all.slice(0, lio), sae: all.slice(lio, lio + sae) } };
}

/**
 * Fuzz game `game`'s random setup on the test map with a random opening. LIO's and SAE's decks holding only one
 * number between them would make createGame refuse the opening (every bid would tie); SAE then gets 1 to 6 instead.
 */
function openingSetup(rng: Rng, game: number): { setup: Setup; seed: string } {
  const { setup, seed } = randomGame(rng, game);
  const mapped = onTestMap(setup);
  const { lio, sae } = mapped.contingency;
  const contingency =
    new Set([...lio, ...sae]).size > 1 ? mapped.contingency : { ...mapped.contingency, sae: [1, 2, 3, 4, 5, 6] };
  return { setup: { ...mapped, contingency, map: { ...mapped.map!, opening: randomOpening(rng) } }, seed };
}

/** Opening game `game`: random on both sides, but with the Easy AI on one side in every third game. */
function playOpeningGame(game: number, watch: (step: GameStep) => void): Played {
  const rng = seededRng(game);
  const { setup, seed } = openingSetup(rng, game);
  const label = `Opening game ${game} (playOpeningGame(${game}) plays it again)`;
  if (game % 3 !== 0) return playGame(ruleset, label, setup, seed, randomChooser(ruleset, rng), watch);
  const choose = easyChooser(ruleset, game % 2 === 0 ? "lio" : "sae", rng);
  return playGame(ruleset, label, setup, seed, choose, watch);
}

type Seen = { ties: number; winners: Record<Side, number>; winnerFirst: number; winnerSecond: number };

/** The opening's events of one game, checked against its opening data. */
function checkOpening(opening: MapOpening, steps: readonly GameStep[], seen: Seen): void {
  const events: GameEvent[] = [];
  for (const step of steps) {
    events.push(...step.events);
    if (step.after.public.pending.some((d) => d.kind === "chooseCard")) break;
  }
  const bids = events.filter((e) => e.kind === "openingBid");
  const last = bids.at(-1)!;
  for (const b of bids.slice(0, -1)) expect(b.winner).toBeNull();
  seen.ties += bids.length - 1;
  const winner: Side = last.lio > last.sae ? "lio" : "sae";
  expect(last.winner).toBe(winner);
  seen.winners[winner]++;
  const chosen = events.filter((e) => e.kind === "openingOrderChosen");
  expect(chosen).toHaveLength(1);
  const order = chosen[0]!;
  if (order.kind !== "openingOrderChosen") throw new Error("no order chosen");
  expect(order.side).toBe(winner);
  if (order.first === winner) seen.winnerFirst++;
  else seen.winnerSecond++;
  const second: Side = order.first === "lio" ? "sae" : "lio";
  const placed = events.filter((e) => e.kind === "influencePlaced");
  expect(placed.map((e) => (e.kind === "influencePlaced" ? e.side : null))).toEqual([
    ...Array<Side>(opening.influence).fill(order.first),
    ...Array<Side>(opening.influence).fill(second),
  ]);
  for (const e of placed) {
    if (e.kind === "influencePlaced") expect(opening.countries[e.side]).toContain(e.country);
  }
}

describe("random games with an opening on the content test map", () => {
  it(
    `plays ${GAMES} random games through the opening to the end, and every check holds at every step`,
    () => {
      let finished = 0;
      const seen: Seen = { ties: 0, winners: { lio: 0, sae: 0 }, winnerFirst: 0, winnerSecond: 0 };
      for (let game = 1; game <= GAMES; game++) {
        const { played, steps } = withSteps((watch) => playOpeningGame(game, watch));
        checkOpening(played.record.setup.map!.opening!, steps, seen);
        expect(played.final.public.opening).toBeUndefined();
        if (played.final.public.status.kind === "over") finished++;
      }
      expect(finished).toBe(GAMES);
      // Both sides win bids, and some bids tie, so each path is followed.
      expect(seen.winners.lio).toBeGreaterThan(0);
      expect(seen.winners.sae).toBeGreaterThan(0);
      expect(seen.ties).toBeGreaterThan(0);
      // Winners place first in some games and second in others (#1097).
      expect(seen.winnerFirst).toBeGreaterThan(0);
      expect(seen.winnerSecond).toBeGreaterThan(0);
    },
    Math.max(120_000, GAMES * 300),
  );
});
