// The saved unfinished game against the AI: what is kept, read back and dropped (Continue game).
import { describe, expect, it } from "vitest";
import { memoryStore } from "../platform/storage.ts";
import { SAVED_AI_GAME_KEY, clearAiGame, parseSavedGame, readAiGame, saveAiGame } from "./savedGame.ts";
import type { SavedAiGame } from "./savedGame.ts";

const GAME: SavedAiGame = {
  v: 1,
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

describe("the saved game against the AI", () => {
  it("is kept under vsAi.savedGame and read back field for field", async () => {
    const store = memoryStore();
    await saveAiGame(store, GAME);
    expect(await store.get(SAVED_AI_GAME_KEY)).not.toBeNull();
    const read = await readAiGame(store);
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
    const read = await readAiGame(store);
    expect(read?.game).toBe("futureGame");
    expect(read?.moves).toEqual([]);
  });

  it("is gone once cleared", async () => {
    const store = memoryStore();
    await saveAiGame(store, GAME);
    await clearAiGame(store);
    expect(await readAiGame(store)).toBeNull();
  });

  it("reads as none when nothing is saved", async () => {
    expect(await readAiGame(memoryStore())).toBeNull();
  });

  const broken: [string, unknown][] = [
    ["another version", { ...GAME, v: 2 }],
    ["an unknown game", { ...GAME, game: "tutorial" }],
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
      expect(await readAiGame(store)).toBeNull();
      expect(await store.get(SAVED_AI_GAME_KEY)).toBeNull();
    });

  it("is dropped when the text is not JSON", () => {
    expect(parseSavedGame("{not json")).toBeNull();
    expect(parseSavedGame(null)).toBeNull();
  });
});
