// The recap of the rival's moves in a whole game on the six-region map, from the engine's own events: every draw behind an
// intervention, a realignment, a tech race try or a crisis is told once, with its result (owner, 24 Dec 2026).
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "../../transport/localMatch.ts";
import { createVsAiSession } from "../../vsAi/session.ts";
import { playOut } from "../../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../../vsAi/test/standInAi.ts";
import { eraText, mapNames } from "../../displayText.ts";
import { moveSummary } from "./moveSummary.ts";

const WHOLE_GAMES_MS = 60_000;

describe("the recap in a whole game", () => {
  it(
    "never repeats a draw that an action's own line tells",
    async () => {
      const standIn = standInAi();
      const session = createVsAiSession({
        human: "lio",
        gameSeed: "six-region-lio",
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
});
