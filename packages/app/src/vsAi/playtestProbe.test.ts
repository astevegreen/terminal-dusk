// The AI playtest harness's read of the game (playtestProbe.ts): a cut-down copy of the human's latest frame, only in
// a build made for the harness. It never holds the game seed or a card in the AI's hand (hard rules 2 and 3).
import type { CardId, Seed } from "@terminal-dusk/engine";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appGames } from "../appGames.ts";
import type { MakeAi } from "./aiOpponent.ts";
import { PLAYTEST_KEYS, exposeForPlaytest, playtestTruth } from "./playtestProbe.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiSnapshot } from "./session.ts";
import { vsAiOptions } from "./sessionOptions.ts";
import { playOut } from "./test/scriptedHuman.ts";
import { standInAi } from "./test/standInAi.ts";

const SEED: Seed = "playtest-probe-seed-never-shown-9c2d";
const WHOLE_GAME_MS = 60_000;
let tick = 0;
const clock = (): number => 1_700_000_000_000 + tick++;

const KEYS = [
  "online",
  "seq",
  "turn",
  "era",
  "score",
  "escalation",
  "status",
  "winner",
  "reason",
  "handCount",
  "decisionKind",
  "decisionId",
  "lastLog",
];

afterEach(() => {
  vi.unstubAllEnvs();
  delete (globalThis as Record<string, unknown>)["__tdPlaytest"];
});

/** Plays the short game against a stand-in Easy AI, keeping each snapshot and every card the AI ever held. */
async function playFreeGame(): Promise<{ snapshots: VsAiSnapshot[]; aiCards: Set<CardId> }> {
  const standIn = standInAi();
  const aiCards = new Set<CardId>();
  const makeAi: MakeAi = (ruleset, side, seed, tier, style) => {
    const ai = standIn.makeAi(ruleset, side, seed, tier, style);
    return {
      answer(view) {
        for (const card of view.mine?.hand ?? []) aiCards.add(card);
        return ai.answer(view);
      },
      stop: () => ai.stop(),
    };
  };
  const session = createVsAiSession(
    vsAiOptions("lio", { clock, newSeed: () => SEED, newAiSeed: () => 5, makeAi, game: appGames.freeGame }),
  );
  const snapshots: VsAiSnapshot[] = [];
  session.subscribe(() => snapshots.push(session.getSnapshot()));
  await playOut(session, { ...standIn, makeAi });
  return { snapshots, aiCards };
}

describe("playtestTruth", () => {
  it(
    "holds exactly the listed keys, frozen, and never the seed or a card in the AI's hand",
    async () => {
      const { snapshots, aiCards } = await playFreeGame();
      const truths = snapshots.map((s) => playtestTruth(s)).filter((t) => t !== null);
      expect(truths.length).toBeGreaterThan(5);
      expect(aiCards.size).toBeGreaterThan(0);
      for (const truth of truths) {
        expect(Object.keys(truth).sort()).toEqual([...KEYS].sort());
        expect(Object.isFrozen(truth)).toBe(true);
        const text = JSON.stringify(truth);
        expect(text).not.toContain(SEED);
        for (const value of Object.values(truth))
          if (typeof value === "string") for (const card of aiCards) expect(value).not.toBe(card);
      }
      expect([...PLAYTEST_KEYS].sort()).toEqual([...KEYS].sort());
      const last = truths.at(-1)!;
      expect(last.status).toBe("over");
      expect(last.reason).not.toBeNull();
      expect(truths[0]!.turn).toBeGreaterThanOrEqual(0);
    },
    WHOLE_GAME_MS,
  );

  it("is null before the first frame", () => {
    const empty = { frame: null, log: [] } as unknown as VsAiSnapshot;
    expect(playtestTruth(empty)).toBeNull();
  });
});

describe("exposeForPlaytest", () => {
  const snapshot = { frame: null, log: [] } as unknown as VsAiSnapshot;

  it("adds nothing to window when the build's VITE_PLAYTEST flag is unset", () => {
    const stop = exposeForPlaytest(() => snapshot);
    expect("__tdPlaytest" in globalThis).toBe(false);
    stop();
    expect("__tdPlaytest" in globalThis).toBe(false);
  });

  it("with the flag, adds a read-only getter of the latest truth, and its clean-up removes it", () => {
    vi.stubEnv("VITE_PLAYTEST", "1");
    const read = vi.fn(() => snapshot);
    const stop = exposeForPlaytest(read);
    expect("__tdPlaytest" in globalThis).toBe(true);
    expect((globalThis as Record<string, unknown>)["__tdPlaytest"]).toBeNull();
    expect(read).toHaveBeenCalled();
    expect(() => {
      (globalThis as Record<string, unknown>)["__tdPlaytest"] = { turn: 9 };
    }).toThrow(TypeError);
    stop();
    expect("__tdPlaytest" in globalThis).toBe(false);
  });
});
