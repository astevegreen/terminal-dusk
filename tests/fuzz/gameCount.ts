// How many random games the fuzz suites play, from FUZZ_GAMES. Moved out of play.ts unchanged, to keep that file
// under the size limit; play.ts re-exports them, so the suites import them from there as before.

/** Games played when FUZZ_GAMES is unset, as in `pnpm test`-style runs of this folder. */
export const DEFAULT_GAMES = 100;

/** How many games to play, from the FUZZ_GAMES environment variable. */
export function gameCount(raw: string | undefined): number {
  if (raw === undefined || raw === "") return DEFAULT_GAMES;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`FUZZ_GAMES must be a whole number of games, not "${raw}"`);
  return n;
}

/** The fewest games a slower suite (map games, neutral and reaction games) plays, when FUZZ_GAMES is at least this. */
export const MAP_GAMES_FLOOR = 200;

/**
 * How many of the slower games to play: a fifth of FUZZ_GAMES, but at least min(FUZZ_GAMES, 200). A map game takes
 * about three times as long as an engine.test.ts game, so at a fifth the four slower suites together cost about as
 * much as the engine suite, and CI's 10,000-game run plays 2,000 of each instead of stopping at 200.
 */
export function mapGameCount(raw: string | undefined): number {
  const games = gameCount(raw);
  return Math.max(Math.min(games, MAP_GAMES_FLOOR), Math.floor(games / 5));
}
