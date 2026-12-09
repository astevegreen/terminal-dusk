// Some random games end by a resignation or a time-out (endings.ts), with every check on every step, so the check
// that nothing stays in force once a game is over (expiryChecks.ts) sees those endings too.
import { describe, expect, it } from "vitest";
import { createGame, pendingFor } from "@terminal-dusk/engine";
import { cutOf, ENDING_SHARE, endingsFor, playEndingGame } from "./endings.ts";
import { playFuzzGame, ruleset } from "./play.ts";

/** Games played; enough for every kind of ending to turn up. */
const GAMES = 500;
/** As engine.test.ts: 150 ms a game, never under 60 s. Only about one game in ten is played, twice. */
const LIMIT_MS = Math.max(60_000, (2 * GAMES * 150) / ENDING_SHARE);

/** An ending's name: its reason, and whether anybody won. */
function endingName(status: { kind: string; winner?: unknown; reason?: unknown }): string {
  return `${String(status.reason)} ${status.winner === null ? "draw" : "win"}`;
}

describe("random games ended by a resignation or a time-out", () => {
  it("picks about one game in ten, the same ones on every run", () => {
    const cut = Array.from({ length: 1000 }, (_, i) => cutOf(i + 1));
    expect(cut).toEqual(Array.from({ length: 1000 }, (_, i) => cutOf(i + 1)));
    const ending = cut.filter((c) => c !== null).length;
    expect(ending).toBeGreaterThan(1000 / ENDING_SHARE / 2);
    expect(ending).toBeLessThan((1000 / ENDING_SHARE) * 2);
  });

  it("while both sides wait to open the turn, the only time-out is a draw on time", () => {
    const r = createGame(ruleset, playFuzzGame(1).record.setup, "fuzz-1");
    if (!r.ok) throw new Error(r.error.code);
    const { state } = r.value;
    expect(pendingFor(state, "lio")).not.toBeNull();
    expect(pendingFor(state, "sae")).not.toBeNull();
    expect(endingsFor(state)).toEqual([
      { system: "resign", side: "lio" },
      { system: "resign", side: "sae" },
      { system: "timeout", side: "both" },
    ]);
  });

  it(
    `over the cut games of the first ${GAMES}, resignations, time-out wins and draws on time all happen; up to its cut each game is played unchanged`,
    () => {
      const seen = new Set<string>();
      for (let game = 1; game <= GAMES; game++) {
        // A game with no cut plays with playFuzzGame's own chooser (endingChooser returns it), so only cut games are
        // played twice: about one in ten, keeping this test's run time small.
        if (cutOf(game) === null) continue;
        const ended = playEndingGame(game);
        const full = playFuzzGame(game);
        const { answers } = ended.record;
        const last = answers.at(-1);
        if (last !== undefined && "system" in last) {
          expect(answers.length - 1).toBe(cutOf(game));
          expect(ended.final.public.status.kind).toBe("over");
          seen.add(endingName(ended.final.public.status as { kind: string; winner?: unknown; reason?: unknown }));
        } else {
          expect(ended.final).toEqual(full.final);
        }
        expect(answers.slice(0, -1)).toEqual(full.record.answers.slice(0, answers.length - 1));
      }
      expect([...seen].sort()).toEqual(["resigned win", "timeout draw", "timeout win"]);
    },
    LIMIT_MS,
  );
});
