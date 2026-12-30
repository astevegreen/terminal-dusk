// @vitest-environment happy-dom
// The side picker with a saved game on the device (playtest, 27 Dec 2026): it offers to continue it, and asks before a
// new game takes its place.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it, vi } from "vitest";
import { memoryStore } from "../platform/storage.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import type { LocalMove } from "../transport/localMatch.ts";
import { saveAiGame, savedAiGameKey } from "./savedGame.ts";
import type { SavedAiGame } from "./savedGame.ts";
import { SidePage } from "./sidePage.tsx";
import { CONTINUE_SAVED, KEEP_SAVED, REPLACES_SAVED, START_NEW, replacesOldest } from "./sidePicker.tsx";

const { screen, render, press, button } = testScreen();
const move = (side: "lio" | "sae"): LocalMove => ({
  side,
  decisionId: "d1",
  expectedSeq: 0,
  value: { kind: "yesNo", yes: true },
});
const SAVED: SavedAiGame = {
  v: 1,
  ruleset: firstDeckRuleset.id,
  game: "freeMapGame",
  human: "sae",
  tier: "hard",
  gameSeed: "a-seed",
  aiSeed: 3,
  moves: [move("lio"), move("sae")],
};

async function show(
  saved: SavedAiGame | null,
  { canOpen = true, store = memoryStore(), keeps }: { canOpen?: boolean; store?: KeyValueStore; keeps?: number } = {},
) {
  if (saved) await saveAiGame(store, 0, saved);
  const onPick = vi.fn();
  const open = vi.fn();
  await render(
    <SidePage
      onPick={onPick}
      store={store}
      rules={firstDeckRuleset.id}
      continuing={{ canOpen: () => canOpen, open }}
      keeps={keeps}
    />,
  );
  await settle();
  return { onPick, open, store };
}

describe("the side picker and the saved game", () => {
  it("names the saved game and opens it from its button", async () => {
    const { open, onPick } = await show(SAVED);
    expect(screen.textContent).toContain("You have a saved game: The short game. You play SAE. AI difficulty: Hard.");
    await press(CONTINUE_SAVED);
    expect(open).toHaveBeenCalledWith({ ...SAVED, slot: 0 });
    expect(onPick).not.toHaveBeenCalled();
  });

  it("asks before a new game replaces it, with the keyboard on the choice that keeps it", async () => {
    const { onPick, store } = await show(SAVED);
    await press("Play as LIO");
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe(REPLACES_SAVED);
    expect(document.activeElement).toBe(button(KEEP_SAVED));
    await press(KEEP_SAVED);
    expect(button("Play as LIO")).toBeDefined();
    expect(await store.get(savedAiGameKey(0))).not.toBeNull();
    await press("Play as LIO");
    await press(START_NEW);
    expect(onPick.mock.calls).toEqual([["lio", 0]]);
  });

  it("does not ask when the player has not moved in the saved game yet", async () => {
    const { onPick } = await show({ ...SAVED, moves: [move("lio")] });
    expect(button(CONTINUE_SAVED)).toBeDefined();
    await press("Play as LIO");
    expect(onPick).toHaveBeenCalledWith("lio", 0);
  });

  it("says nothing and asks nothing with no save, one from other rules, or one whose game the app no longer has", async () => {
    for (const [saved, canOpen] of [
      [null, true],
      [{ ...SAVED, ruleset: "some-other-rules" }, true],
      [SAVED, false],
    ] as const) {
      const { onPick } = await show(saved, { canOpen });
      expect(screen.textContent).not.toContain("saved game");
      await press("Play as SAE");
      expect(onPick).toHaveBeenCalledWith("sae", 0);
    }
  });

  it("starts the picked side once a slow or failing store has answered", async () => {
    let fail: () => void = () => {};
    const store = {
      ...memoryStore(),
      get: () => new Promise<string | null>((_, reject) => (fail = () => reject(new Error("no")))),
    };
    const { onPick } = await show(null, { store });
    await press("Play as LIO");
    expect(onPick).not.toHaveBeenCalled();
    fail();
    await settle();
    expect(onPick.mock.calls).toEqual([["lio", 0]]);
  });
});

describe("the side picker for an owner of the Full Game, who may keep several games", () => {
  const several = async (count: number): Promise<KeyValueStore> => {
    const store = memoryStore();
    // The first slot was played last, so the last slot is the oldest.
    for (let slot = 0; slot < count; slot++) {
      const game = slot === count - 1 ? "mapGame" : "freeMapGame";
      await saveAiGame(store, slot, { ...SAVED, game, savedAt: 1_000_000 - slot });
    }
    return store;
  };

  it("starts a new game beside the saved ones without asking, and offers the last played", async () => {
    const { onPick, open } = await show(null, { store: await several(2), keeps: 20 });
    expect(screen.textContent).toContain("You have 2 saved games, all under Continue game. The last one you played:");
    await press(CONTINUE_SAVED);
    expect(open.mock.calls[0]?.[0]).toMatchObject({ slot: 0, game: "freeMapGame" });
    await press("Play as LIO");
    expect(onPick.mock.calls).toEqual([["lio", 2]]);
  });

  it("asks at 20 games, naming the one played longest ago", async () => {
    const { onPick } = await show(null, { store: await several(20), keeps: 20 });
    await press("Play as SAE");
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe(replacesOldest(20));
    expect(screen.textContent).toContain("The base game. You play SAE.");
    await press(START_NEW);
    expect(onPick.mock.calls).toEqual([["sae", 19]]);
  });

  it("asks a player with several games left from before a refund", async () => {
    const { onPick } = await show(null, { store: await several(3) });
    await press("Play as LIO");
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe(replacesOldest(3));
  });

  it("does not land on a game another tab saved after the page opened", async () => {
    const store = memoryStore();
    const { onPick } = await show(null, { store, keeps: 20 });
    await saveAiGame(store, 0, SAVED);
    await press("Play as LIO");
    expect(onPick.mock.calls).toEqual([["lio", 1]]);
  });

  it("goes on by itself when the purchase is found while it asks", async () => {
    const store = await several(1);
    const onPick = vi.fn();
    const page = (keeps: number) => (
      <SidePage
        onPick={onPick}
        store={store}
        rules={firstDeckRuleset.id}
        continuing={{ canOpen: () => true, open: vi.fn() }}
        keeps={keeps}
      />
    );
    await render(page(1));
    await press("Play as LIO");
    expect(button(KEEP_SAVED)).toBeDefined();
    await render(page(20));
    expect(onPick.mock.calls).toEqual([["lio", 1]]);
  });
});
