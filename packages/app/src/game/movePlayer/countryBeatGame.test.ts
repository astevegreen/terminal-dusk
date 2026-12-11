// The fold of a frame's events onto the frame before it (countryBeat.ts, #887) gives the next frame's own influence, in
// a whole game on the six-region map. If a rule ever changes influence with an event the fold does not know, this
// fails, instead of the screen quietly showing the wrong numbers during a move (Decision (architect) on #887).
import type { InfluenceEntry } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "../../transport/localMatch.ts";
import { createVsAiSession } from "../../vsAi/session.ts";
import { playOut } from "../../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../../vsAi/test/standInAi.ts";
import { overlayOf, withInfluence } from "./countryBeat.ts";

const WHOLE_GAMES_MS = 60_000;

const numbers = (influence: readonly InfluenceEntry[] | undefined): Record<string, string> =>
  Object.fromEntries(
    (influence ?? []).filter((e) => e.lio > 0 || e.sae > 0).map((e) => [e.country, `${e.lio}/${e.sae}`]),
  );

describe("folding a frame's events onto the frame before it", () => {
  it(
    "gives the influence of the next frame, for every step of a whole game",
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
      let checked = 0;
      let placements = 0;
      let swings = 0;
      for (let i = 1; i < frames.length; i++) {
        const [before, after] = [frames[i - 1]!, frames[i]!];
        if (after.seq !== before.seq + 1) continue;
        placements += after.events.filter((e) => e.kind === "influencePlaced").length;
        swings += after.events.filter((e) => e.kind === "intervened" || e.kind === "realigned").length;
        const folded = withInfluence(before.view.public, overlayOf(after.events, after.events.length - 1));
        expect(numbers(folded.influence), `step ${after.seq}`).toEqual(numbers(after.view.public.influence));
        checked++;
      }
      expect(checked).toBeGreaterThan(5);
      expect(placements).toBeGreaterThan(0);
      // The fold also removes influence (an intervention takes the rival's, a realignment the loser's), so the game must
      // contain at least one of them for the check above to cover those cases.
      expect(swings).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );
});
