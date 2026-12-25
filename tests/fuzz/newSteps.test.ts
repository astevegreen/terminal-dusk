// The card overhaul's new steps (newSteps.ts) in random games, half on the content test map: every check at every step
// (play.ts), the limits' own checks (limitChecks.ts), the fixed changes' (fixedChecks.ts), and every shape reached. A
// game that ends has never asked a side for an answer it could not give, so a limit that leaves nothing open lets the
// game go on.
import type { Setup, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { withSteps } from "./coverage.ts";
import type { StepWatcher } from "./coverage.ts";
import { checkFixed, noFixedSeen } from "./fixedChecks.ts";
import { checkLimits, noLimitsSeen } from "./limitChecks.ts";
import { newStepsRuleset } from "./newSteps.ts";
import { easyChooser, mapGameCount, playGame, randomChooser, randomGame } from "./play.ts";
import type { GameRecord } from "./play.ts";
import { seededRng } from "./random.ts";
import { onTestMap } from "./testMap.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const GAMES = mapGameCount(process.env["FUZZ_GAMES"]);

/** `setup` with its score track started 1 short of an end, LIO's or SAE's: there a card's move soon wins the game. */
function nearEnd(setup: Setup, side: Side): Setup {
  const { map } = setup;
  if (map?.scoring === undefined) throw new Error("the test map has no score track");
  const { end } = map.scoring.track;
  const track = { end, start: side === "lio" ? 1 - end : end - 1 };
  return { ...setup, map: { ...map, scoring: { ...map.scoring, track } } };
}

/** New-steps game `game`: fuzz game `game`'s setup, on the test map when `game` is even, played at random, but for two games
 *  in six, both on the map, where the Easy AI has one side. Two in ten, on the map, start with the score near an end. */
function playNewStepsGame(game: number, watch?: StepWatcher): GameRecord {
  const rng = seededRng(game);
  const { setup, seed } = randomGame(rng, game);
  const label = `New-steps game ${game} (playNewStepsGame(${game}) in newSteps.test.ts plays it again)`;
  const easy = new Map<number, Side>([
    [0, "lio"],
    [2, "sae"],
  ]).get(game % 6);
  const chooser = easy === undefined ? randomChooser(newStepsRuleset, rng) : easyChooser(newStepsRuleset, easy, rng);
  const onMap = game % 2 === 0 ? onTestMap(setup) : setup;
  const near = new Map<number, Side>([
    [4, "lio"],
    [8, "sae"],
  ]).get(game % 10);
  const start = near === undefined ? onMap : nearEnd(onMap, near);
  return playGame(newStepsRuleset, label, start, seed, chooser, watch).record;
}

describe("the card overhaul's new steps in random games", () => {
  it("both sides have each shape of limited spend", () => {
    const spends = newStepsRuleset.cards.flatMap((card) =>
      card.effect.flatMap((step) => (step.op === "trigger" ? step.do : [step])),
    );
    for (const key of ["in", "placeOnly", "oncePerCountry", "flatCost"] as const) {
      const sides = spends.flatMap((step) => (step.op === "spendPoints" && step[key] !== undefined ? [step.side] : []));
      expect(new Set(sides), key).toEqual(new Set(["lio", "sae"]));
    }
  });

  it(
    `plays ${GAMES} games to the end, every check at every step, and reaches every shape of the new steps`,
    () => {
      const seen = noLimitsSeen();
      const fixed = noFixedSeen();
      for (let game = 1; game <= GAMES; game++) {
        const { steps } = withSteps((watch) => playNewStepsGame(game, watch));
        for (const step of steps) {
          try {
            checkLimits(step, seen);
            checkFixed(step, fixed);
          } catch (error) {
            throw new Error(`New-steps game ${game}: ${String(error)}`, { cause: error });
          }
        }
      }
      for (const [what, n] of Object.entries({ ...seen, ...fixed })) expect(n, what).toBeGreaterThan(0);
    },
    Math.max(120_000, GAMES * 300),
  );

  it("game 378: SAE's card moves the score onto the track's end before its play's cardPlayed hook (#1285)", () => {
    // Found by CI's 2,000 games: the game was over at once, with c64's trigger still waiting for that play.
    const { steps } = withSteps((watch) => playNewStepsGame(378, watch));
    const { before, events, after } = steps.at(-1)!;
    expect(after.public.status).toEqual({ kind: "over", winner: "sae", reason: "trackEnd" });
    expect(before?.public.triggers.map((t) => t.source)).toContain("c64");
    expect(events.filter((e) => e.kind === "triggerFired")).toEqual([]);
  });
});
