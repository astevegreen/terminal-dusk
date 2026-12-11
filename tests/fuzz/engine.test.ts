// Fuzz suite: plays FUZZ_GAMES random games and checks invariants 1, 3, 4, 5 and 6 of
// docs/architecture.md ("Guardrails", "Fuzz suite") at every step. See tests/fuzz/play.ts.
import { describe, expect, it } from "vitest";
import { extraStepsRuleset, firstExtraStepsRuleset } from "./extraSteps.ts";
import { FIXED_GAMES } from "./fixedGames.ts";
import { playEndingGame } from "./endings.ts";
import { gameCount, playRecorded, ruleset } from "./play.ts";

// tests/ has no Node type definitions; this is the one Node global the suite reads.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const GAMES = gameCount(process.env["FUZZ_GAMES"]);
/** The fuzz rulesets a fixed game may name by ID. */
const RULESETS = [ruleset, extraStepsRuleset, firstExtraStepsRuleset];

describe("engine fuzz suite", () => {
  it(
    `plays ${GAMES} random games to the end, each with its own seed, and every invariant holds at every step`,
    () => {
      // playEndingGame throws, with the game's record, when an invariant fails. One game in ten ends early by a
      // resignation or a time-out (endings.ts).
      let finished = 0;
      for (let game = 1; game <= GAMES; game++) {
        if (playEndingGame(game).final.public.status.kind === "over") finished++;
      }
      expect(finished).toBe(GAMES);
    },
    // Measured 28 Oct 2026: about 16 ms per game with this suite alone, about 33 ms with the whole fuzz folder running
    // in parallel. 30 Nov 2026: about 25 ms per game with the whole folder, but 100 ms per game was not enough while
    // the PC ran other work (27 Nov, docs/follow-ups.md). The limit is 150 ms per game, six times the busy figure,
    // and never under 60 s; CI's 10,000 games stay inside the fuzz job's 30 minutes.
    // A failure stops at the first failing game.
    Math.max(60_000, GAMES * 150),
  );

  it.each(FIXED_GAMES)(
    "replays every answer of the fixed game $name with every check, to its recorded status and score",
    ({ name, ruleset: id = ruleset.id, record, final }) => {
      const rules = RULESETS.find((r) => r.id === id);
      expect(rules, `the ruleset ${id}`).toBeDefined();
      const played = playRecorded(name, record, rules);
      expect(played.record.answers).toHaveLength(record.answers.length);
      expect({ status: played.final.public.status, score: played.final.public.score ?? null }).toEqual(final);
    },
  );
});
