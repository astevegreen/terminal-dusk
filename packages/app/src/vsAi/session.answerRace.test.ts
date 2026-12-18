// A decision both sides answer at once (the lead cards, a both-sides secret Yes/No such as e1-neu-008): the human's
// answer must not be lost when the AI's answer reaches the match first and moves the game's seq on, while the human's
// own decision still waits.
import type { AnswerValue } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { fixtureConfig, fixtureRuleset } from "../testMode/fixture.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { LocalMatch } from "../transport/localMatch.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiSession } from "./session.ts";
import { flush } from "./test/scriptedHuman.ts";
import { standInAi } from "./test/standInAi.ts";

const GAME_SEED = "game-seed-never-shown-7f3a";
let tick = 0;
const clock = (): number => 1_700_000_000_000 + tick++;

describe("the human answering a both-sides decision just after the AI", () => {
  it("is taken, not refused as stale, when the AI's answer reached the match first", async () => {
    const standIn = standInAi({ hold: true });
    let session: VsAiSession | null = null;
    let humanAnswer: Promise<void> | null = null;
    let seqWhenTapped = -1;
    // The human taps while the AI's answer is already queued at the match but not yet made: the tap reads the frame
    // from before the AI's move.
    const makeMatch = (seed: string, matchClock: () => number) => {
      const made = createLocalMatch(fixtureRuleset, fixtureConfig, seed, matchClock);
      if (!made.ok) return made;
      const real = made.value;
      const transportFor: LocalMatch["transportFor"] = (viewer) => {
        const transport = real.transportFor(viewer);
        if (viewer !== "sae") return transport;
        return {
          ...transport,
          submit: (s) => {
            const queued = transport.submit(s);
            const live = session as VsAiSession | null;
            const frame = live?.getSnapshot().frame;
            const hand = frame?.view.mine?.hand ?? [];
            if (live && frame?.decision?.kind === "chooseCard" && hand[0] && humanAnswer === null) {
              seqWhenTapped = frame.seq;
              const pick: AnswerValue = { kind: "chooseCard", card: hand[0] };
              humanAnswer = live.answer(pick);
            }
            return queued;
          },
        };
      };
      return { ok: true as const, value: { ...real, transportFor } };
    };
    session = createVsAiSession({
      human: "lio",
      gameSeed: GAME_SEED,
      aiSeed: 11,
      clock,
      makeAi: standIn.makeAi,
      makeMatch,
    });
    expect(session.getSnapshot().frame?.decision?.kind).toBe("chooseCard");
    standIn.release();
    await flush();
    expect(humanAnswer).not.toBeNull();
    await humanAnswer;
    await flush();
    const snapshot = session.getSnapshot();
    expect(snapshot.refusal).toBeNull();
    // Both picks are in: the lead cards are past, so the game moved on beyond the AI's own move.
    expect(snapshot.frame?.seq).toBeGreaterThan(seqWhenTapped + 1);
    expect(snapshot.frame?.decision?.kind).not.toBe("chooseCard");
    session.stop();
  });
});
