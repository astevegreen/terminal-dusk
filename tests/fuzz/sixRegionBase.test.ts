// The shipped base game (#1139): random games and Easy-against-random games of the host's six-region config, set up as
// the app starts a real game (the first deck, the six-region map with its Credibility, opening and era-scoring cap).
// playGame runs every fuzz check on every step (hard rules 1, 3, 4 and 5 among them); on top, each step's Credibility
// and cap (baseGameChecks.ts), each game's opening (openingChecks.ts) and the event that opens Era 2 (september.ts) are
// checked. The suite fails unless random play reaches each rule: gaps, both sides short at once, a scoring held at the
// cap, both bid winners and September 11.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { seedHash } from "@terminal-dusk/engine";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { checkBaseGameStep, noBaseGameSeen } from "./baseGameChecks.ts";
import type { BaseGameSeen } from "./baseGameChecks.ts";
import { withSteps } from "./coverage.ts";
import type { GameStep, StepWatcher } from "./coverage.ts";
import { checkOpening, noOpeningSeen } from "./openingChecks.ts";
import { easyChooser, gameCount, playGame, randomChooser } from "./play.ts";
import type { Chooser, Played } from "./play.ts";
import { seededRng } from "./random.ts";
import { checkSeptember, noSeptemberSeen } from "./september.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

// A twentieth of FUZZ_GAMES, at least 20: a real-card game is many times slower than a fuzz one, so CI's 10,000-game
// run plays 500 of them (about 0.4 s each on a laptop).
const GAMES = Math.max(20, Math.floor(gameCount(process.env["FUZZ_GAMES"]) / 20));

/** The side the Easy AI plays, by the game's number modulo 3: LIO, SAE, or neither (random on both sides). */
const EASY_SIDE: readonly (Side | null)[] = ["lio", "sae", null];

/**
 * `choose`, with about half of `side`'s answers marked as the host's (`standIn`), as when the host plays for a side
 * whose player is away (#1140): the stand-in branch of the Credibility checks, the opening's included, runs in fuzz.
 * Its own `rng`, so the choices themselves are the same as without the marks.
 */
function withStandIns(choose: Chooser, side: Side, rng: ReturnType<typeof seededRng>): Chooser {
  return (state) => {
    const answer = choose(state);
    if (answer === null || answer.side !== side || rng.int(2) === 0) return answer;
    return { ...answer, standIn: true };
  };
}

/** The side the host stands in for, by the game's number modulo 4: none, none, none or SAE. */
const standInSide = (game: number): Side | null => (game % 4 === 3 ? "sae" : null);

/**
 * Game `game` of the shipped setup, every third game with Easy on one side, as the 2025-2027 suite does; every fourth
 * with the host standing in for SAE on about half its answers.
 */
function playBaseGame(game: number, watch: StepWatcher): Played {
  const rng = seededRng(game);
  const { setup } = sixRegionMapConfig();
  // base-b since the card overhaul's batch 3 (#1106): with its deck, the 50 quick games of base- never left both
  // sides short at one turn's end (500 games did).
  const seed = `base-b-${game}`;
  const easy = EASY_SIDE[game % 3]!;
  const played = easy === null ? randomChooser(FIRST_DECK_RULESET, rng) : easyChooser(FIRST_DECK_RULESET, easy, rng);
  const standIn = standInSide(game);
  const choose = standIn === null ? played : withStandIns(played, standIn, seededRng(1_000_000 + game));
  const label = `Base game ${game} (sixRegionBase.test.ts, playBaseGame(${game}) plays it again)`;
  return playGame(FIRST_DECK_RULESET, label, { ...setup, seedHash: seedHash(seed) }, seed, choose, watch);
}

/**
 * Credibility and the cap on each kept step of game `game`, once playGame's own checks have passed. They run after the
 * game, not in playGame's watcher, because playGame plays a failing record again without its watcher and would then
 * call a real failure of these checks the machine's.
 */
function checkGameSteps(game: number, steps: readonly GameStep[], seen: BaseGameSeen): void {
  for (const [answer, step] of steps.entries()) {
    try {
      checkBaseGameStep(step, seen);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const where = `Base game ${game}, after answer ${answer} (turn ${step.after.public.turn})`;
      throw new Error(`${where}: ${message}. playBaseGame(${game}) plays it again.`, { cause: err });
    }
  }
}

describe("random games of the shipped base game on the six-region map", () => {
  it(
    `plays ${GAMES} games through the opening to the end; Credibility, the era cap and every check hold at every step`,
    () => {
      const { setup } = sixRegionMapConfig();
      const map = setup.map!;
      // The shipped setup carries the three rules this suite is for.
      expect(map.credibility).toBeDefined();
      expect(map.opening).toBeDefined();
      expect(map.scoring?.maxMove).toBe(10);
      const seen = noBaseGameSeen();
      const opening = noOpeningSeen();
      const september = noSeptemberSeen();
      for (let game = 1; game <= GAMES; game++) {
        const { played, steps } = withSteps((watch) => playBaseGame(game, watch));
        checkGameSteps(game, steps, seen);
        checkOpening(map.opening!, steps, opening);
        checkSeptember(steps, september);
        expect(played.final.public.status.kind).toBe("over");
      }
      // Random play reaches each rule: gaps, both sides short at one turn's end, a side short but excused (#1140), a
      // scoring held at the cap, and bids won by both sides.
      expect(seen.gaps).toBeGreaterThan(0);
      expect(seen.bothShort).toBeGreaterThan(0);
      expect(seen.excused).toBeGreaterThan(0);
      // The host's stand-in answers (every fourth game): a side short but excused because the game played for it.
      expect(seen.standIns).toBeGreaterThan(0);
      expect(seen.standInExcused).toBeGreaterThan(0);
      expect(seen.scorings).toBeGreaterThan(0);
      expect(seen.capped).toBeGreaterThan(0);
      expect(opening.winners.lio).toBeGreaterThan(0);
      expect(opening.winners.sae).toBeGreaterThan(0);
      expect(september.started).toBeGreaterThan(0);
      expect(september.asked).toBeGreaterThan(0);
    },
    Math.max(300_000, GAMES * 5000),
  );
});
