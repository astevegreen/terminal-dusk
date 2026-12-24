// @vitest-environment happy-dom
// The owner's playtest of 3 plays a turn (#940, docs/proposals/plays-per-turn.md): in the dev server's Test mode a
// button starts the real game on the six-region map against the Medium AI with 3 plays a turn. Every other game keeps
// 2, and a release build has neither Test mode nor the button (#911).
// The second test game (#1106, answer 6) is opened the same way: hands of 6, a lead card and 3 plays, never saved.
import type { Frame } from "@terminal-dusk/host";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { appGames } from "../appGames.ts";
import { playsText } from "../displayText.ts";
import { memoryStore } from "../platform/storage.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import { TIER_KEY } from "../vsAi/difficulty.tsx";
import { SAVED_AI_GAME_KEY } from "../vsAi/savedGame.ts";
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
const HANDS_BUTTON = "Test: hands of 6, 3 plays";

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

const numbers = ({ view }: Frame) => [view.public.handSize, view.public.playsPerTurn];

describe("the test game's numbers (#1106)", () => {
  // The hands are dealt after the opening's questions; tools/balance/hand.test.mjs plays whole games of it.
  it("gives hands of 6 and 3 plays a turn", () => {
    expect(numbers(firstFrame(appGames.testHandsGame.makeMatch))).toEqual([6, 3]);
  });
  it("counts 6 plays a turn on screen, 3 a side", () => {
    const { view } = firstFrame(appGames.testHandsGame.makeMatch);
    expect(playsText(view.public)).toBe("Plays this turn: 0 of 6");
  });
  it("leaves every other game at hands of 8, and the 3-plays option at 8 and 3", () => {
    for (const game of [appGames.mapGame, appGames.game, appGames.futureGame, appGames.freeMapGame])
      expect(numbers(firstFrame(game.makeMatch))).toEqual([8, 2]);
    expect(numbers(firstFrame(appGames.testPlaysGame.makeMatch))).toEqual([8, 3]);
  });
});

describe("Test mode's hands-of-6 button (#1106)", () => {
  it("starts it against the Medium AI, even when another difficulty is chosen", async () => {
    const store = memoryStore();
    await store.set(TIER_KEY, "hard");
    await mount({ testMode: true, store });
    await press("Test mode");
    await press(HANDS_BUTTON);
    expect(screen.textContent).toContain(appGames.testHandsGame.note);
    await press("Play as LIO");
    expect(made.map((o) => o.tier)).toEqual(["medium"]);
    expect(numbers(firstFrame(made[0]!.makeMatch!))).toEqual([6, 3]);
  });
  it("is never saved, so a saved real game stays as it was and Continue game never opens this one", async () => {
    const store = memoryStore();
    const saved = JSON.stringify({
      v: 1,
      game: "mapGame",
      human: "lio",
      tier: "easy",
      gameSeed: "s",
      aiSeed: 1,
      moves: [],
    });
    await store.set(SAVED_AI_GAME_KEY, saved);
    await mount({ testMode: true, store });
    await press("Test mode");
    await press(HANDS_BUTTON);
    await press("Play as LIO");
    await settle();
    expect(appGames.testHandsGame.saveKey).toBeUndefined();
    expect(made[0]!.onSave).toBeUndefined();
    expect(await store.get(SAVED_AI_GAME_KEY)).toBe(saved);
  });
  it("goes back to Test mode, where the 3-plays button still works", async () => {
    await mount({ testMode: true });
    await press("Test mode");
    await press(HANDS_BUTTON);
    await press("Back");
    expect(screen.querySelector("h1")!.textContent).toBe("Test mode");
    await press(BUTTON);
    expect(screen.textContent).toContain(appGames.testPlaysGame.note);
  });
  it("is not offered without Test mode, as in a release build", async () => {
    await mount();
    expect(screen.textContent).not.toContain(HANDS_BUTTON);
    expect(screen.textContent).not.toContain("hands of 6");
  });
});
