// @vitest-environment happy-dom
// The nudge to the tutorial (owner, 24 Dec 2026, in chat: "Do all three"): the page where you pick a side offers the
// tutorial first to a player who has never opened it on this device, and says nothing once they have.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { appGames } from "../appGames.ts";
import { TutorialScreen, VsAiScreen } from "../lazyScreens.tsx";
import { memoryStore } from "../platform/storage.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { preloadOnly } from "../test/preloadOnly.ts";
import { settle, testScreen } from "../test/screen.ts";
import { PLAYED_KEY } from "./tutorialNudge.tsx";

beforeAll(() => preloadOnly(VsAiScreen, TutorialScreen));

vi.mock("./TutorialScreen.tsx", async (original) => ({
  ...(await original<typeof import("./TutorialScreen.tsx")>()),
  TutorialScreen: ({ onHome }: { onHome?: () => void }) => (
    <button type="button" onClick={onHome}>
      Leave the tutorial
    </button>
  ),
}));

const { screen, render, press, button } = testScreen();
const SHORT = "Play a short game: The Thaw (Era 1)";
const NUDGE = "Play the tutorial first";

async function open(store?: KeyValueStore): Promise<void> {
  await render(
    <App
      clock={() => 0}
      newSeed={() => "nudge-seed"}
      newAiSeed={() => 1}
      freeMapGame={appGames.freeMapGame}
      {...(store ? { store } : {})}
    />,
  );
  await settle();
}

describe("the tutorial nudge", () => {
  it("offers the tutorial above the sides, opens it, and is gone from then on", async () => {
    const store = memoryStore();
    await open(store);
    await press(SHORT);
    expect(screen.textContent).toContain("New here?");
    const order = button(NUDGE)!.compareDocumentPosition(button("Play as LIO")!);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.activeElement).toBe(button("Play as LIO"));
    await press(NUDGE);
    await press("Leave the tutorial");
    await press(SHORT);
    expect(button("Play as LIO")).toBeDefined();
    expect(button(NUDGE)).toBeUndefined();
    expect(await store.get(PLAYED_KEY)).toBe("yes");
  });

  it("says nothing to a player who has opened the tutorial on an earlier visit", async () => {
    const store = memoryStore();
    await store.set(PLAYED_KEY, "yes");
    await open(store);
    await press(SHORT);
    expect(button("Play as LIO")).toBeDefined();
    expect(button(NUDGE)).toBeUndefined();
  });

  it("counts the tutorial opened from the home menu", async () => {
    await open(memoryStore());
    await press("Tutorial");
    await press("Leave the tutorial");
    await press(SHORT);
    expect(button(NUDGE)).toBeUndefined();
  });

  it("stays away when the store answers only after the tutorial has opened", async () => {
    const late = Promise.withResolvers<string | null>();
    const store = memoryStore();
    await open({ ...store, get: (key) => (key === PLAYED_KEY ? late.promise : store.get(key)) });
    await press("Tutorial");
    late.resolve(null);
    await settle();
    await press("Leave the tutorial");
    await press(SHORT);
    expect(button(NUDGE)).toBeUndefined();
  });

  it("says nothing where nothing can be kept, or it would come back for ever", async () => {
    await open();
    await press(SHORT);
    expect(button("Play as LIO")).toBeDefined();
    expect(button(NUDGE)).toBeUndefined();
  });
});
