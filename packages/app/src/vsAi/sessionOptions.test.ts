// Which games against the AI are kept on the device, and how a saved one starts again (Continue game).
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { appGames } from "../appGames.ts";
import { memoryStore } from "../platform/storage.ts";
import type { LocalMove } from "../transport/localMatch.ts";
import type { KeptAiGame } from "./savedGame.ts";
import { savedAiGameKey } from "./savedGame.ts";
import { vsAiOptions } from "./sessionOptions.ts";
import { readSavedGame, readSavedGames } from "./test/readSavedGame.ts";
import { standInAi } from "./test/standInAi.ts";

const setup = {
  clock: () => 1_700_000_000_000,
  newSeed: () => "fresh-seed",
  newAiSeed: () => 9,
  makeAi: standInAi().makeAi,
};
const MOVES: LocalMove[] = [{ side: "lio", decisionId: "d1", expectedSeq: 0, value: { kind: "yesNo", yes: true } }];

describe("saving a game against the AI", () => {
  it("keeps a home menu game's moves with its rules, seeds, side, difficulty and game", async () => {
    const store = memoryStore();
    const options = vsAiOptions("sae", { ...setup, game: appGames.futureGame, tier: "hard", store });
    options.onSave?.(MOVES);
    const saved = await readSavedGame(store);
    expect(saved).toEqual({
      v: 1,
      ruleset: firstDeckRuleset.id,
      game: "futureGame",
      human: "sae",
      tier: "hard",
      gameSeed: "fresh-seed",
      aiSeed: 9,
      moves: MOVES,
      savedAt: 1_700_000_000_000,
    });
  });

  it("tells the session when the store drops the write, so the player can be told (#1156)", async () => {
    const dropping = { ...memoryStore(), set: () => Promise.resolve() };
    const options = vsAiOptions("lio", { ...setup, game: appGames.mapGame, store: dropping });
    expect(await options.onSave?.(MOVES)).toBe(false);
    const keeping = vsAiOptions("lio", { ...setup, game: appGames.mapGame, store: memoryStore() });
    expect(await keeping.onSave?.(MOVES)).toBe(true);
  });

  it("clears the save when the game is over", async () => {
    const store = memoryStore();
    const options = vsAiOptions("lio", { ...setup, game: appGames.mapGame, store });
    options.onSave?.(MOVES);
    options.onSave?.(null);
    expect(await readSavedGame(store)).toBeNull();
  });

  it("writes and clears its own save only, beside the player's other games", async () => {
    const store = memoryStore();
    const first = vsAiOptions("lio", { ...setup, game: appGames.mapGame, store, slot: 0 });
    const second = vsAiOptions("sae", { ...setup, game: appGames.futureGame, store, slot: 1 });
    await first.onSave?.(MOVES);
    await second.onSave?.(MOVES);
    await first.onSave?.([...MOVES, ...MOVES]);
    expect((await readSavedGames(store)).map(({ game, moves }) => [game, moves.length])).toEqual([
      ["mapGame", 2],
      ["futureGame", 1],
    ]);
    await first.onSave?.(null);
    expect((await readSavedGame(store))?.game).toBe("futureGame");
  });

  it.each([
    ["the map-less game", appGames.game],
    ["Test mode's playtest", appGames.testPlaysGame],
    ["the developer fixture", undefined],
  ])("never saves %s, which no home menu entry opens", (_what, game) => {
    const options = vsAiOptions("lio", { ...setup, game, store: memoryStore() });
    expect(options.onSave).toBeUndefined();
  });

  it("saves nothing without a store", () => {
    expect(vsAiOptions("lio", { ...setup, game: appGames.mapGame }).onSave).toBeUndefined();
  });

  it("the home menu's three games each have their own save key", () => {
    expect([appGames.mapGame.saveKey, appGames.freeMapGame.saveKey, appGames.futureGame.saveKey]).toEqual([
      "mapGame",
      "freeMapGame",
      "futureGame",
    ]);
  });
});

describe("resuming a saved game against the AI", () => {
  it("starts from the saved seeds and moves, not fresh ones, and saves in the same place under the same seeds", async () => {
    const store = memoryStore();
    const saved: KeptAiGame = {
      slot: 3,
      v: 1,
      ruleset: firstDeckRuleset.id,
      game: "mapGame",
      human: "lio",
      tier: "easy",
      gameSeed: "saved-seed",
      aiSeed: 77,
      moves: MOVES,
      savedAt: 5,
    };
    const options = vsAiOptions("lio", { ...setup, game: appGames.mapGame, tier: "easy", store }, saved);
    expect(options.gameSeed).toBe("saved-seed");
    expect(options.aiSeed).toBe(77);
    expect(options.resume).toEqual(MOVES);
    await options.onSave?.(MOVES);
    expect((await readSavedGame(store))?.gameSeed).toBe("saved-seed");
    expect(await store.get(savedAiGameKey(3))).not.toBeNull();
    // Only opened, so not played now; a move is.
    expect((await readSavedGame(store))?.savedAt).toBe(5);
    await options.onSave?.([...MOVES, ...MOVES]);
    expect((await readSavedGame(store))?.savedAt).toBe(1_700_000_000_000);
  });
});
