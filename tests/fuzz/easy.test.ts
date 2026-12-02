// The Easy AI inside the fuzz suite (#91): every third game has it on one side, with every invariant checked.
import { SIDES } from "@terminal-dusk/engine";
import type { Answer, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { answeredSteps, withSteps } from "./coverage.ts";
import type { GameStep, StepWatcher } from "./coverage.ts";
import { easyChooser, playGame, randomGame, ruleset } from "./play.ts";
import type { Played } from "./play.ts";
import { branchTaken } from "./playedBy.ts";
import { seededRng } from "./random.ts";

// Whole games and deep searches take seconds here, and far longer on a loaded PC: past Vitest's 5-second default.
const WHOLE_GAMES_MS = 60_000;

type Final = Played["final"];
type Branches = { then: number; else: number };
/** An Easy game that passed every check, and the playedBy branches it took, counted from that same pass. */
type EasyGame = { played: Played; branches: Branches };

/** Fuzz game `game` with Easy as `easy`, played with every check. */
function playEasyGame(easy: Side, game: number, watch?: StepWatcher): Played {
  const rng = seededRng(game);
  const { setup, seed } = randomGame(rng, game);
  return playGame(ruleset, `Easy as ${easy}, game ${game}`, setup, seed, easyChooser(ruleset, easy, rng), watch);
}

/** How many playedBy branch markers of R5b's cards a game's answered steps record, by branch. */
function playedByBranches(steps: readonly GameStep[]): Branches {
  const counts = { then: 0, else: 0 };
  for (const { events } of answeredSteps(steps)) {
    for (const event of events) {
      const branch = branchTaken(event);
      if (branch !== null) counts[branch.branch]++;
    }
  }
  return counts;
}

const gamesBySide = new Map<Side, EasyGame[]>();
/** Fuzz games 1-20 with Easy as `easy`, each played once with every check, its branches counted from that pass. */
function easyGames(easy: Side): EasyGame[] {
  const known = gamesBySide.get(easy);
  if (known !== undefined) return known;
  const games = Array.from({ length: 20 }, (_, i) => {
    const { played, steps } = withSteps((watch) => playEasyGame(easy, i + 1, watch));
    return { played, branches: playedByBranches(steps) };
  });
  gamesBySide.set(easy, games);
  return games;
}

/** The last states of fuzz games 1-20 with Easy as `easy`. */
const easyFinals = (easy: Side): Final[] => easyGames(easy).map((game) => game.played.final);

describe("Easy in the fuzz games", () => {
  it(
    "answers its own side's decisions with the AI on either side, and the game still passes every check",
    () => {
      for (const easy of SIDES) {
        const finals = easyFinals(easy);
        expect(finals).toHaveLength(20);
        for (const final of finals) expect(final.public.status.kind).toBe("over");
      }
    },
    WHOLE_GAMES_MS,
  );

  it("reaches the lasting markers of R4b's cards: as each side, at least one Easy game ends with markers set", () => {
    for (const easy of SIDES) {
      const marked = easyFinals(easy).filter((f) => f.public.status.kind === "over" && f.public.markers.length > 0);
      expect(marked.length, `Easy as ${easy}`).toBeGreaterThan(0);
    }
  });

  it("reaches the playedBy tests of R5b's cards: as each side, Easy games record both branches and pass every check", () => {
    for (const easy of SIDES) {
      // playGame runs every check, R5b's check that each playedBy test took the right branch included.
      const totals = { then: 0, else: 0 };
      for (const { branches } of easyGames(easy)) {
        totals.then += branches.then;
        totals.else += branches.else;
      }
      expect({ easy, then: totals.then > 0, else: totals.else > 0 }).toEqual({ easy, then: true, else: true });
    }
  });

  it(
    "does not always answer first in the simultaneous opening pick",
    () => {
      const firstSides = new Set<Side | "both">();
      // Games 1-20 with Easy as lio are the ones easyGames already played and checked; only 21-30 are played here.
      const played = [
        ...easyGames("lio").map((game) => game.played),
        ...Array.from({ length: 10 }, (_, i) => playEasyGame("lio", 21 + i)),
      ];
      expect(played).toHaveLength(30);
      for (const game of played) {
        const answers: Answer[] = game.record.answers;
        firstSides.add(answers[0]!.side);
      }
      expect(firstSides.size).toBe(2);
    },
    WHOLE_GAMES_MS,
  );
});
