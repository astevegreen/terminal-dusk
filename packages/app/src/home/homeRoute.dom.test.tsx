// @vitest-environment happy-dom
// The App from its home panel (#769), mounted whole in a stand-in page: each entry opens what its button opened, for an
// owner and for a free player (#686), and the AI difficulty chosen on the panel reaches the game and its Details drawer
// (#508), also when the game is started from Play online's "Play the AI while you wait".
import { ERA_1_FREE_BUTTON } from "@terminal-dusk/host/first-deck";
import { act } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { preloadScreens } from "../lazyScreen.tsx";
import { App, playerGames } from "../App.tsx";
import { appGames } from "../appGames.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../online/signIn.ts";
import { PLAYER, TOKEN, createFakeLobby } from "../online/test/fakeLobby.ts";
import { TICKET } from "../online/test/rankedRig.ts";
import { memoryStore } from "../platform/storage.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import { fakeTimers } from "../transport/test/remoteGame.ts";
import type { OwnedEntitlements } from "../tutorial/edition.ts";
import { TIER_KEY } from "../vsAi/difficulty.tsx";
import { FULL_GAME_TAG } from "./HomeScreen.tsx";
import type { VsAiOptions } from "../vsAi/session.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";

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
// The tutorial starts its own game with the worker AI; here only which edition it was opened with matters.
vi.mock("../tutorial/TutorialScreen.tsx", () => ({
  TutorialScreen: ({ edition }: { edition: string }) => <p>{`The tutorial, ${edition} edition`}</p>,
}));

const { screen, render, button, press } = testScreen();
const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };
const OWNER: OwnedEntitlements = { owned: [{ platform: "web", source: "checkout" }], platform: "web" };

beforeEach(() => {
  made.length = 0;
});

async function mount(
  extra: { entitlements?: OwnedEntitlements; store?: KeyValueStore; online?: OnlineSetup; testMode?: boolean } = {},
) {
  await render(<App {...props} {...appGames} {...extra} />);
  await settle();
}
const radio = (name: string): HTMLInputElement => {
  const label = [...screen.querySelectorAll("label")].find((l) => l.textContent === name);
  expect(label, `a "${name}" radio`).toBeDefined();
  return label!.querySelector("input")!;
};
const chosenTier = (): string | undefined =>
  screen.querySelector<HTMLInputElement>('input[name="ai-difficulty"]:checked')?.value;
const choose = (name: string): Promise<void> => act(async () => radio(name).click());

const ENTRIES = ["Play against the AI", "Play the 2025-2027 game", ERA_1_FREE_BUTTON] as const;
/** The same entries as a free player reads them: the Full Game's two carry its tag (#913). */
const FREE_AI = `${ENTRIES[0]} ${FULL_GAME_TAG}`;
const FREE_FUTURE = `${ENTRIES[1]} ${FULL_GAME_TAG}`;
const FREE_ENTRIES = [FREE_AI, FREE_FUTURE, ENTRIES[2]] as const;
const freeGame = playerGames(appGames, false);

// The screens off the first load (#1031) are fetched once, so each test below finds them at once.
beforeAll(preloadScreens);

describe("each entry opens what its old button opened (#769)", () => {
  it.each([
    ["an owner", OWNER, ENTRIES, [appGames.mapGame.note, appGames.futureGame.note, appGames.freeMapGame.note], "full"],
    // The free game on every entry (#686), its note saying which Full Game entry it stands in for (#913).
    [
      "a free player",
      undefined,
      FREE_ENTRIES,
      [freeGame.vsAi!.note, freeGame.vsAiFuture!.note, appGames.freeMapGame.note],
      "free",
    ],
  ] as const)("for %s", async (_who, entitlements, entries, notes, edition) => {
    for (const [i, entry] of entries.entries()) {
      await mount(entitlements ? { entitlements } : {});
      await press(entry);
      expect(screen.querySelector("h1")!.textContent, entry).toBe("Play against the AI");
      expect(screen.querySelector("p")!.textContent, entry).toBe(notes[i]);
      await press("Back");
      expect(button("Play online"), "Back returns to the home panel").toBeDefined();
    }
    await press("Tutorial");
    expect(screen.textContent).toContain(`The tutorial, ${edition} edition`);
  });

  it("opens Play online and, in the dev server's build, Test mode", async () => {
    await mount({ testMode: true });
    await press("Play online");
    expect(screen.querySelector("h1")!.textContent).toBe("Play online");
    await press("Back");
    await press("Test mode");
    expect(screen.querySelector("h1")!.textContent).toBe("Test mode");
  });
});

describe("a release build (#911)", () => {
  it("has no Test mode on the home panel when the app is not told to show it", async () => {
    await mount();
    expect(button("Play online")).toBeDefined();
    const texts = [...screen.querySelectorAll("button")].map((b) => b.textContent);
    expect(texts).not.toContain("Test mode");
    expect(screen.textContent).not.toContain("Test mode");
  });
});

describe("the AI difficulty chosen on the home panel (#508, #769)", () => {
  it("is Medium for a new player, and Medium reaches the game and the Details drawer", async () => {
    await mount({ store: memoryStore() });
    expect(chosenTier()).toBe("medium");
    await press(FREE_AI);
    expect(screen.querySelectorAll('input[name="ai-difficulty"]')).toHaveLength(0);
    expect(button("Play as SAE")).toBeDefined();
    await press("Play as LIO");
    expect(made.map((o) => o.tier)).toEqual(["medium"]);
    expect(screen.textContent).toContain("AI difficulty: Medium");
  });

  it("is saved, and reaches the game and the Details drawer from the panel", async () => {
    const store = memoryStore();
    await mount({ store });
    await choose("Hard");
    expect(await store.get(TIER_KEY)).toBe("hard");
    await press(FREE_AI);
    await press("Play as SAE");
    expect(made.map((o) => o.tier)).toEqual(["hard"]);
    expect(screen.textContent).toContain("AI difficulty: Hard");
  });

  it("is read back on the next visit, and kept when the player goes Back from the side picker", async () => {
    const store = memoryStore();
    await store.set(TIER_KEY, "easy");
    await mount({ store });
    expect(chosenTier()).toBe("easy");
    await press(FREE_AI);
    await press("Back");
    expect(chosenTier()).toBe("easy");
    await press(FREE_FUTURE);
    await press("Play as LIO");
    expect(made.map((o) => o.tier)).toEqual(["easy"]);
  });

  it("reaches the game with no store at all", async () => {
    await mount();
    await choose("Easy");
    await press(FREE_AI);
    await press("Play as LIO");
    expect(made.map((o) => o.tier)).toEqual(["easy"]);
  });

  it("never restarts a running game when the saved difficulty is read late, and never overrides a pick", async () => {
    let answer: (saved: string) => void = () => {};
    const slow: KeyValueStore = { ...memoryStore(), get: () => new Promise((resolve) => (answer = resolve)) };
    await mount({ store: slow });
    await press(FREE_AI);
    await press("Play as LIO");
    await act(async () => answer("hard"));
    await settle();
    expect(made.map((o) => o.tier)).toEqual(["medium"]);
    expect(screen.textContent).toContain("AI difficulty: Medium");
  });

  it("reaches the game started from Play online's offer to play the AI", async () => {
    const fake = createFakeLobby();
    const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
    const snapshot: SignInSnapshot = { kind: "signedIn", userId: PLAYER, busy: false, refusal: null };
    const signIn = {
      getSnapshot: () => snapshot,
      subscribe: () => () => {},
      start: () => Promise.resolve(),
      signOut: () => Promise.resolve(),
      accessToken: () => Promise.resolve(TOKEN),
    } as unknown as SignIn;
    fake.answerNext({ status: 200, body: [] });
    await render(<App {...props} {...appGames} online={online} signIn={signIn} timers={fakeTimers()} />);
    await settle();
    await choose("Hard");
    await press("Play online");
    fake.answerNext({ status: 200, body: [] });
    fake.answerNext({ status: 200, body: [{ id: TICKET, preset: "normal", side: null }] });
    await press("Find a ranked game");
    await press("Play the AI while you wait");
    expect(screen.querySelectorAll('input[name="ai-difficulty"]')).toHaveLength(0);
    await press("Play as LIO");
    expect(made.map((o) => o.tier)).toEqual(["hard"]);
    expect(screen.textContent).toContain("AI difficulty: Hard");
  });
});

describe("an entry pressed before the games arrive (#1031, #1041)", () => {
  it("keeps the home menu, focus on the entry, until the games come; then the side picker opens on its first side", async () => {
    await render(<App {...props} {...appGames} entitlements={OWNER} gamesPending />);
    await settle();
    const entry = button("Play against the AI");
    entry?.focus();
    await press("Play against the AI");
    expect(button("Play against the AI")).toBe(entry);
    expect(document.activeElement).toBe(entry);
    await render(<App {...props} {...appGames} entitlements={OWNER} />);
    await settle();
    expect(button("Play as LIO")).toBeDefined();
    expect(document.activeElement).toBe(button("Play as LIO"));
  });
});
