// The recap of the rival's moves in a whole game on the six-region map, from the engine's own events: every draw behind an
// intervention or a realignment is told once, with its result (owner, 24 Dec 2026).
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "../../transport/localMatch.ts";
import { createVsAiSession } from "../../vsAi/session.ts";
import { playOut } from "../../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../../vsAi/test/standInAi.ts";
import { eraText, mapNames } from "../../displayText.ts";
import { recapLines } from "./moveNotes.ts";
import { receive, start } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";

const WHOLE_GAMES_MS = 60_000;

/** Every frame LIO's screen gets in one whole game against a scripted AI. */
async function wholeGame(gameSeed: string): Promise<Frame[]> {
  const standIn = standInAi();
  const session = createVsAiSession({
    human: "lio",
    gameSeed,
    aiSeed: 7,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
    ruleset: firstDeckRuleset,
    makeMatch: (seed, now) => createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), seed, now),
    label: firstDeckCardName,
  });
  const frames: Frame[] = [];
  session.subscribe(() => {
    const frame = session.getSnapshot().frame;
    if (frame && frames.at(-1)?.seq !== frame.seq) frames.push(frame);
  });
  await playOut(session, standIn);
  return frames;
}

/** The recap once a frame has settled, whether the play going on is LIO's, and whether SAE spent points in the frame. */
type Settled = { seq: number; own: boolean; rivalSpent: boolean; lines: readonly string[] };

function settledRecaps(frames: readonly Frame[]): Settled[] {
  let state = start(frames[0]!);
  let lastPlayed: string | undefined;
  return frames.slice(1).map((frame) => {
    state = receive(state, frame, { pace: "live", walks: false, instant: true });
    const { inPlayBy, playsMade } = frame.view.public;
    lastPlayed = frame.events.findLast((e) => e.kind === "cardPlayed")?.side ?? lastPlayed;
    return {
      seq: frame.seq,
      own: (playsMade === 0 ? inPlayBy[0] : lastPlayed) === "lio",
      rivalSpent: frame.events.some((e) => e.kind === "pointsSpent" && e.side === "sae"),
      lines: recapLines(state, firstDeckCardName) ?? [],
    };
  });
}

describe("the recap in a whole game", () => {
  it(
    "never repeats a draw that an action's own line tells",
    async () => {
      const frames = await wholeGame("six-region-lio");
      let told = 0;
      for (const { events, view, seq } of frames) {
        const draws = events.filter((e) => e.kind === "contingencyDrawn").length;
        const results = events.filter((e) => e.kind === "intervened" || e.kind === "realigned");
        const theirs = results.every((e) => e.side === "sae");
        const settled = results.reduce((sum, e) => sum + (e.kind === "realigned" ? 2 : 1), 0);
        if (settled === 0 || !theirs || draws !== settled) continue;
        const names = { ...mapNames(view.public), card: firstDeckCardName, era: eraText };
        const lines = moveSummary(events, "lio", names) ?? [];
        expect(
          lines.filter((l) => l.includes("contingency was drawn")),
          `step ${seq}`,
        ).toEqual([]);
        expect(
          lines.filter((l) => /^(Intervened|Realigned) /.test(l)),
          `step ${seq}`,
        ).toHaveLength(results.length);
        told++;
      }
      expect(told).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "never tells the rival's side of a card the player played as the rival's move, with every frame settled",
    async () => {
      const settled: Settled[] = [];
      for (const seed of ["six-region-lio", "recap-2", "recap-3"])
        settled.push(...settledRecaps(await wholeGame(seed)));
      // In the rival's own play of a card "SAE played for 3 points" is true; in these it would be about the player's.
      const others = settled.filter(({ own, lines }) => own || lines.some((l) => /^SAE played (?!for )/.test(l)));
      expect(others.filter(({ lines }) => lines.some((l) => /^SAE played for /.test(l)))).toEqual([]);
      expect(settled.filter(({ own, rivalSpent }) => own && rivalSpent).length).toBeGreaterThan(0);
      // Told by the card's name when the rival's own move follows it.
      expect(settled.flatMap(({ lines }) => lines).filter((l) => /('s|s') event[:.]/.test(l)).length).toBeGreaterThan(
        0,
      );
    },
    WHOLE_GAMES_MS,
  );
});
