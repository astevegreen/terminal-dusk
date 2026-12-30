// The saved unfinished game against the AI: what is kept, read back and dropped (Continue game).
import { describe, expect, it } from "vitest";
import { memoryStore } from "../platform/storage.ts";
import {
  LEGACY_RULESET,
  OTHER_RULES,
  OWNER_SAVED_GAMES,
  clearAiGame,
  isFromOtherRules,
  parseSavedGame,
  readAiGames,
  saveAiGame,
  savedAiGameKey,
} from "./savedGame.ts";
import type { KeptAiGame, KeptSave, SavedAiGame } from "./savedGame.ts";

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

type Store = ReturnType<typeof memoryStore>;
/** The only save, or null. */
async function readOnly(store: Store, current = RULES): Promise<KeptSave | null> {
  const read = await readAiGames(store, current);
  expect(read.length).toBeLessThan(2);
  return read[0] ?? null;
}
/** The saved game, which these tests expect to open under the same rules. */
async function readGame(store: Store): Promise<KeptAiGame | null> {
  const read = await readOnly(store);
  if (read !== null && isFromOtherRules(read)) throw new Error("the save is from other rules");
  return read;
}

describe("the saved game against the AI", () => {
  it("is kept under vsAi.savedGame and read back field for field", async () => {
    const store = memoryStore();
    await saveAiGame(store, 0, GAME);
    expect(await store.get(savedAiGameKey(0))).not.toBeNull();
    const read = await readGame(store);
    expect(read?.game).toBe("mapGame");
    expect(read?.human).toBe("sae");
    expect(read?.tier).toBe("hard");
    expect(read?.aiSeed).toBe(42);
    expect(read?.moves).toEqual(GAME.moves);
  });

  it("holds one game in a slot: a new save there takes the old one's place", async () => {
    const store = memoryStore();
    await saveAiGame(store, 0, GAME);
    await saveAiGame(store, 0, { ...GAME, game: "futureGame", moves: [] });
    const read = await readGame(store);
    expect(read?.game).toBe("futureGame");
    expect(read?.moves).toEqual([]);
  });

  it("is gone once cleared", async () => {
    const store = memoryStore();
    await saveAiGame(store, 0, GAME);
    await clearAiGame(store, 0);
    expect(await readOnly(store)).toBeNull();
  });

  it("reads as none when nothing is saved", async () => {
    expect(await readOnly(memoryStore())).toBeNull();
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
      await store.set(savedAiGameKey(0), JSON.stringify(saved));
      expect(await readOnly(store)).toBeNull();
      expect(await store.get(savedAiGameKey(0))).toBeNull();
    });

  it("is dropped when the text is not JSON", () => {
    expect(parseSavedGame("{not json", RULES)).toBeNull();
    expect(parseSavedGame(null, RULES)).toBeNull();
  });
});

describe("several saved games against the AI", () => {
  it("keeps each in its own slot, up to an owner's 20, and clears only the one named", async () => {
    const store = memoryStore();
    for (let slot = 0; slot < OWNER_SAVED_GAMES; slot++) await saveAiGame(store, slot, { ...GAME, aiSeed: slot });
    const seeds = async () => (await readAiGames(store, RULES)).map((kept) => !isFromOtherRules(kept) && kept.aiSeed);
    expect(await seeds()).toEqual(Array.from({ length: 20 }, (_, i) => i));
    await clearAiGame(store, 7);
    expect(await seeds()).toEqual(Array.from({ length: 20 }, (_, i) => i).filter((i) => i !== 7));
  });

  it("still finds the one game saved by an earlier version, which has no time", async () => {
    const store = memoryStore();
    await store.set("vsAi.savedGame", JSON.stringify(GAME));
    expect(await readOnly(store)).toEqual({ ...GAME, slot: 0 });
  });

  it("drops one that can't be read and keeps the others", async () => {
    const store = memoryStore();
    await store.set(savedAiGameKey(1), "{not json");
    await saveAiGame(store, 2, { ...GAME, savedAt: 5 });
    expect(await readOnly(store)).toEqual({ ...GAME, savedAt: 5, slot: 2 });
    expect(await store.get(savedAiGameKey(1))).toBeNull();
  });

  it("reads a game whose time makes no sense as one without a time", () => {
    expect(parseSavedGame(JSON.stringify({ ...GAME, savedAt: "yesterday" }), RULES)).toEqual(GAME);
  });
});

describe("a save from other rules", () => {
  // JSON leaves an undefined field out, as in a save from before saves named their rules.
  const WITHOUT_ID = { ...GAME, ruleset: undefined };
  const kept = async (saved: unknown, current: string): Promise<{ read: unknown; same: boolean }> => {
    const store = memoryStore();
    const text = JSON.stringify(saved);
    await store.set(savedAiGameKey(0), text);
    const read = await readOnly(store, current);
    return { read, same: (await store.get(savedAiGameKey(0))) === text };
  };

  it("is named as such, never handed over to play, and stays on the device", async () => {
    expect(await kept(GAME, "rules-later")).toEqual({ read: { slot: 0, kind: OTHER_RULES }, same: true });
  });

  it("is never judged broken, whatever else has changed since", async () => {
    const old = { ...GAME, game: "a-game-no-longer-made", tier: "expert", moves: [{ nothing: "known" }] };
    expect(await kept(old, "rules-later")).toEqual({ read: { slot: 0, kind: OTHER_RULES }, same: true });
  });

  it("with no ruleset id counts as saved under the rules in force when saves began to carry one", async () => {
    expect(await kept(WITHOUT_ID, LEGACY_RULESET)).toEqual({
      read: { ...GAME, ruleset: LEGACY_RULESET, slot: 0 },
      same: true,
    });
    expect(await kept(WITHOUT_ID, "rules-later")).toEqual({ read: { slot: 0, kind: OTHER_RULES }, same: true });
  });
});
