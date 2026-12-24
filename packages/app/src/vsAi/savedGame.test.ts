// The saved unfinished game against the AI: what is kept, read back and dropped (Continue game).
import { describe, expect, it } from "vitest";
import { memoryStore } from "../platform/storage.ts";
import {
  LEGACY_RULESET,
  OTHER_RULES,
  SAVED_AI_GAME_KEY,
  clearAiGame,
  parseSavedGame,
  readAiGame,
  saveAiGame,
} from "./savedGame.ts";
import type { SavedAiGame } from "./savedGame.ts";

const RULES = "rules-now";
const GAME: SavedAiGame = {
  v: 1,
  ruleset: RULES,
  game: "mapGame",
  human: "sae",
  tier: "hard",
  gameSeed: "seed-for-the-test",
  aiSeed: 42,
  moves: [
    { side: "lio", decisionId: "d1", expectedSeq: 0, value: { kind: "yesNo", yes: true } },
    { side: "sae", resign: true },
  ],
};

/** The saved game, which these tests expect to open under the same rules. */
async function readGame(store: ReturnType<typeof memoryStore>): Promise<SavedAiGame | null> {
  const read = await readAiGame(store, RULES);
  if (read === OTHER_RULES) throw new Error("the save is from other rules");
  return read;
}

describe("the saved game against the AI", () => {
  it("is kept under vsAi.savedGame and read back field for field", async () => {
    const store = memoryStore();
    await saveAiGame(store, GAME);
    expect(await store.get(SAVED_AI_GAME_KEY)).not.toBeNull();
    const read = await readGame(store);
    expect(read?.game).toBe("mapGame");
    expect(read?.human).toBe("sae");
    expect(read?.tier).toBe("hard");
    expect(read?.aiSeed).toBe(42);
    expect(read?.moves).toEqual(GAME.moves);
  });

  it("is one game: a new save takes the old one's place", async () => {
    const store = memoryStore();
    await saveAiGame(store, GAME);
    await saveAiGame(store, { ...GAME, game: "futureGame", moves: [] });
    const read = await readGame(store);
    expect(read?.game).toBe("futureGame");
    expect(read?.moves).toEqual([]);
  });

  it("is gone once cleared", async () => {
    const store = memoryStore();
    await saveAiGame(store, GAME);
    await clearAiGame(store);
    expect(await readAiGame(store, RULES)).toBeNull();
  });

  it("reads as none when nothing is saved", async () => {
    expect(await readAiGame(memoryStore(), RULES)).toBeNull();
  });

  const broken: [string, unknown][] = [
    ["another version", { ...GAME, v: 2 }],
    ["an unknown game", { ...GAME, game: "tutorial" }],
    ["a ruleset that is not text", { ...GAME, ruleset: 7 }],
    ["an unknown side", { ...GAME, human: "LIO" }],
    ["an unknown difficulty", { ...GAME, tier: "expert" }],
    ["a seed that is not text", { ...GAME, gameSeed: 7 }],
    ["an AI seed that is not a whole number", { ...GAME, aiSeed: 1.5 }],
    ["moves that are not a list", { ...GAME, moves: {} }],
    ["a move of no side", { ...GAME, moves: [{ decisionId: "d1", expectedSeq: 0, value: { kind: "yesNo" } }] }],
    ["a move with no decision", { ...GAME, moves: [{ side: "lio", expectedSeq: 0, value: { kind: "yesNo" } }] }],
    ["a move with no answer", { ...GAME, moves: [{ side: "lio", decisionId: "d1", expectedSeq: 0 }] }],
    ["a resignation with more in it", { ...GAME, moves: [{ side: "lio", resign: true, value: 1 }] }],
  ];
  for (const [what, saved] of broken)
    it(`is dropped and removed when it has ${what}`, async () => {
      const store = memoryStore();
      await store.set(SAVED_AI_GAME_KEY, JSON.stringify(saved));
      expect(await readAiGame(store, RULES)).toBeNull();
      expect(await store.get(SAVED_AI_GAME_KEY)).toBeNull();
    });

  it("is dropped when the text is not JSON", () => {
    expect(parseSavedGame("{not json", RULES)).toBeNull();
    expect(parseSavedGame(null, RULES)).toBeNull();
  });
});

describe("a save from other rules", () => {
  // JSON leaves an undefined field out, as in a save from before saves named their rules.
  const WITHOUT_ID = { ...GAME, ruleset: undefined };
  const kept = async (saved: unknown, current: string): Promise<{ read: unknown; same: boolean }> => {
    const store = memoryStore();
    const text = JSON.stringify(saved);
    await store.set(SAVED_AI_GAME_KEY, text);
    const read = await readAiGame(store, current);
    return { read, same: (await store.get(SAVED_AI_GAME_KEY)) === text };
  };

  it("is named as such, never handed over to play, and stays on the device", async () => {
    expect(await kept(GAME, "rules-later")).toEqual({ read: OTHER_RULES, same: true });
  });

  it("is never judged broken, whatever else has changed since", async () => {
    const old = { ...GAME, game: "a-game-no-longer-made", tier: "expert", moves: [{ nothing: "known" }] };
    expect(await kept(old, "rules-later")).toEqual({ read: OTHER_RULES, same: true });
  });

  it("with no ruleset id counts as saved under the rules in force when saves began to carry one", async () => {
    expect(await kept(WITHOUT_ID, LEGACY_RULESET)).toEqual({ read: { ...GAME, ruleset: LEGACY_RULESET }, same: true });
    expect(await kept(WITHOUT_ID, "rules-later")).toEqual({ read: OTHER_RULES, same: true });
  });
});
