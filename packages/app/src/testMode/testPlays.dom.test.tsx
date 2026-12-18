// @vitest-environment happy-dom
// The owner's playtest of 3 plays a turn (#940, docs/proposals/plays-per-turn.md): in the dev server's Test mode a
// button starts the real game on the six-region map against the Medium AI with 3 plays a turn. Every other game keeps
// 2, and a release build has neither Test mode nor the button (#911).
import type { Frame } from "@terminal-dusk/host";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { appGames } from "../appGames.ts";
import { memoryStore } from "../platform/storage.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import { TIER_KEY } from "../vsAi/difficulty.tsx";
import type { VsAiGame } from "../vsAi/VsAiScreen.tsx";
import type { VsAiOptions } from "../vsAi/session.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { TestModeScreen, VsAiScreen } from "../lazyScreens.tsx";
import { preloadOnly } from "../test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(TestModeScreen, VsAiScreen));

/** The options of every vs-AI session the screens have made. The sessions are the real ones, with a stand-in AI. */
const made = vi.hoisted((): VsAiOptions[] => []);
vi.mock("../vsAi/session.ts", async () => {
  const actual = await vi.importActual<typeof import("../vsAi/session.ts")>("../vsAi/session.ts");
  return {
    createVsAiSession: (options: VsAiOptions) => {
      made.push(options);
      return actual.createVsAiSession({ ...options, makeAi: standInAi({ hold: true }).makeAi });
    },
  };
});

const { screen, render, button, press } = testScreen();
const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };
const BUTTON = "Real game vs Medium AI, 3 plays";

beforeEach(() => {
  made.length = 0;
});

async function mount(extra: { testMode?: boolean; store?: KeyValueStore } = {}) {
  await render(<App {...props} {...appGames} {...extra} />);
  await settle();
}

/** The first frame LIO sees in a match `makeMatch` starts. */
function firstFrame(makeMatch: VsAiGame["makeMatch"]): Frame {
  const made = makeMatch("plays-940", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  let first: Frame | undefined;
  made.value.transportFor("lio").subscribe((frame) => {
    first ??= frame;
  });
  if (!first) throw new Error("no frame");
  return first;
}

describe("the games' plays a turn (#940)", () => {
  it("the Test mode playtest game gives each side 3 plays a turn, 6 in all", () => {
    expect(firstFrame(appGames.testPlaysGame.makeMatch).view.public.playsPerTurn).toBe(3);
  });
  it("a normal game still gives 2", () => {
    for (const game of [appGames.mapGame, appGames.game, appGames.futureGame, appGames.freeMapGame])
      expect(firstFrame(game.makeMatch).view.public.playsPerTurn).toBe(2);
  });
});

describe("Test mode's 3-plays button (#940)", () => {
  it("starts the real game against the Medium AI at 3 plays, even when another difficulty is chosen", async () => {
    const store = memoryStore();
    await store.set(TIER_KEY, "hard");
    await mount({ testMode: true, store });
    await press("Test mode");
    await press(BUTTON);
    expect(screen.querySelector("h1")!.textContent).toBe("Play against the AI");
    expect(screen.textContent).toContain(appGames.testPlaysGame.note);
    await press("Play as LIO");
    expect(made.map((o) => o.tier)).toEqual(["medium"]);
    expect(firstFrame(made[0]!.makeMatch!).view.public.playsPerTurn).toBe(3);
  });
  it("goes back to Test mode", async () => {
    await mount({ testMode: true });
    await press("Test mode");
    await press(BUTTON);
    await press("Back");
    expect(screen.querySelector("h1")!.textContent).toBe("Test mode");
  });
  it("asks Are you sure? before the game menu's Home leaves the game, as the tutorial does; Stay keeps it", async () => {
    await mount({ testMode: true });
    await press("Test mode");
    await press(BUTTON);
    await press("Play as LIO");
    await press("Home");
    expect(screen.textContent).toContain("Are you sure?");
    expect(screen.querySelector("h1")?.textContent).not.toBe("Test mode");
    await press("Stay");
    expect(screen.textContent).not.toContain("Are you sure?");
    await press("Home");
    await press("Yes, go home");
    expect(screen.querySelector("h1")!.textContent).toBe("Test mode");
  });
  it("is not in a release build: no Test mode, so no button", async () => {
    await mount();
    expect(screen.textContent).not.toContain("Test mode");
    expect(screen.textContent).not.toContain(BUTTON);
    expect(button("Play online")).toBeDefined();
  });
});
