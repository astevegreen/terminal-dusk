// @vitest-environment happy-dom
// The owner's test game (#1106, answer 6): in the dev server's Test mode a button starts the real first deck on the
// six-region map against the Medium AI with hands of 6, a lead card and 3 plays. Every other game keeps hands of 8
// and 2 plays, the game is never saved, and a release build has neither Test mode nor the button (#911).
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

const { screen, render, press } = testScreen();
const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };
const BUTTON = "Test: hands of 6, 3 plays";

beforeEach(() => {
  made.length = 0;
});

async function mount(extra: { testMode?: boolean; store?: KeyValueStore } = {}) {
  await render(<App {...props} {...appGames} {...extra} />);
  await settle();
}

/** The first frame LIO sees in a match `makeMatch` starts. */
function firstFrame(makeMatch: VsAiGame["makeMatch"]): Frame {
  const match = makeMatch("hands-1106", () => 0);
  if (!match.ok) throw new Error(match.error.code);
  let first: Frame | undefined;
  match.value.transportFor("lio").subscribe((frame) => {
    first ??= frame;
  });
  if (!first) throw new Error("no frame");
  return first;
}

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
    await press(BUTTON);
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
    await press(BUTTON);
    await press("Play as LIO");
    await settle();
    expect(appGames.testHandsGame.saveKey).toBeUndefined();
    expect(made[0]!.onSave).toBeUndefined();
    expect(await store.get(SAVED_AI_GAME_KEY)).toBe(saved);
  });
  it("goes back to Test mode, where the 3-plays button still works", async () => {
    await mount({ testMode: true });
    await press("Test mode");
    await press(BUTTON);
    await press("Back");
    expect(screen.querySelector("h1")!.textContent).toBe("Test mode");
    await press("Real game vs Medium AI, 3 plays");
    expect(screen.textContent).toContain(appGames.testPlaysGame.note);
  });
  it("is not offered without Test mode, as in a release build", async () => {
    await mount();
    expect(screen.textContent).not.toContain(BUTTON);
    expect(screen.textContent).not.toContain("hands of 6");
  });
});
