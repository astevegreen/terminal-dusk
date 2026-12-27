// @vitest-environment happy-dom
// The side picker with a saved game on the device (playtest, 27 Dec 2026): it offers to continue it, and asks before a
// new game takes its place.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it, vi } from "vitest";
import { memoryStore } from "../platform/storage.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import type { LocalMove } from "../transport/localMatch.ts";
import { SAVED_AI_GAME_KEY, saveAiGame } from "./savedGame.ts";
import type { SavedAiGame } from "./savedGame.ts";
import { SidePage } from "./sidePage.tsx";
import { CONTINUE_SAVED, KEEP_SAVED, REPLACES_SAVED, START_NEW } from "./sidePicker.tsx";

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
  {
    canOpen = true,
    known = true,
    store = memoryStore(),
  }: { canOpen?: boolean; known?: boolean; store?: KeyValueStore } = {},
) {
  if (saved) await saveAiGame(store, saved);
  const onPick = vi.fn();
  const open = vi.fn();
  await render(
    <SidePage
      onPick={onPick}
      store={store}
      rules={firstDeckRuleset.id}
      continuing={{ canOpen: () => canOpen, known, open }}
    />,
  );
  await settle();
  return { onPick, open, store };
}

describe("the side picker and the saved game", () => {
  it("names the saved game and opens it from its button", async () => {
    const { open, onPick } = await show(SAVED);
    expect(screen.textContent).toContain("You have a saved game: The free game. You play SAE. AI difficulty: Hard.");
    await press(CONTINUE_SAVED);
    expect(open).toHaveBeenCalledWith(SAVED);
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
    expect(await store.get(SAVED_AI_GAME_KEY)).not.toBeNull();
    await press("Play as LIO");
    await press(START_NEW);
    expect(onPick.mock.calls).toEqual([["lio"]]);
  });

  it("does not ask when the player has not moved in the saved game yet", async () => {
    const { onPick } = await show({ ...SAVED, moves: [move("lio")] });
    expect(button(CONTINUE_SAVED)).toBeDefined();
    await press("Play as LIO");
    expect(onPick).toHaveBeenCalledWith("lio");
  });

  it("says nothing and asks nothing with no save, one from other rules, or one this player can't open", async () => {
    for (const [saved, canOpen] of [
      [null, true],
      [{ ...SAVED, ruleset: "some-other-rules" }, true],
      [SAVED, false],
    ] as const) {
      const { onPick } = await show(saved, { canOpen });
      expect(screen.textContent).not.toContain("saved game");
      await press("Play as SAE");
      expect(onPick).toHaveBeenCalledWith("sae");
    }
  });

  it("still asks, with no Continue button, while it is not known what the player owns", async () => {
    const { onPick } = await show(SAVED, { canOpen: false, known: false });
    expect(button(CONTINUE_SAVED)).toBeUndefined();
    await press("Play as SAE");
    expect(onPick).not.toHaveBeenCalled();
    expect(button(START_NEW)).toBeDefined();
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
    expect(onPick.mock.calls).toEqual([["lio"]]);
  });
});
