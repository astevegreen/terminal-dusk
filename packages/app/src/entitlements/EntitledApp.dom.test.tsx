// @vitest-environment happy-dom
// The App fed from real entitlements (#686): mounted whole in a stand-in page (happy-dom), signed in or out against a
// fake Supabase. No request for a signed-out player, a failed check said in words, a sign-in followed by a read, and
// a running game that an answer arriving late never restarts.
import { act } from "react";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { appGames } from "../appGames.ts";
import { playerGames } from "../App.tsx";
import { ERA_1_FREE_BUTTON } from "@terminal-dusk/host/first-deck";
import { FULL_GAME_TAG } from "../home/HomeScreen.tsx";
import { SESSION_KEY } from "../online/signIn.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import { STORED } from "../online/test/signInRig.ts";
import { memoryStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import type { VsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { OFFER_TEXT } from "../tutorial/FullGameOffer.tsx";
import { saveAiGame } from "../vsAi/savedGame.ts";
import { readSavedGame } from "../vsAi/test/readSavedGame.ts";
import type { SavedAiGame } from "../vsAi/savedGame.ts";
import { VsAiScreen } from "../vsAi/VsAiScreen.tsx";
import type { VsAiGame } from "../vsAi/VsAiScreen.tsx";
import { EntitledApp } from "./EntitledApp.tsx";
import { CHECKING, CHECK_FAILED, RETRY } from "./EntitlementNotice.tsx";
import { WEB_ROW, fakeEntitlements } from "./test/fakeEntitlements.ts";
import { VsAiScreen as LazyVsAiScreen, TutorialScreen, OnlineScreen } from "../lazyScreens.tsx";
import { preloadOnly } from "../test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(LazyVsAiScreen, TutorialScreen, OnlineScreen));

/** Every vs-AI session the screens have made, in order. The sessions are the real ones. */
const made = vi.hoisted((): VsAiSession[] => []);
vi.mock("../vsAi/session.ts", async () => {
  const actual = await vi.importActual<typeof import("../vsAi/session.ts")>("../vsAi/session.ts");
  return {
    createVsAiSession: (...args: Parameters<typeof actual.createVsAiSession>) => {
      const session = actual.createVsAiSession(...args);
      made.push(session);
      return session;
    },
  };
});

const NOW = STORED.expiresAt - 3_600_000;
// One function each for the whole file, as in the real app: only the game a screen is handed changes between renders.
const clock = (): number => NOW;
const newSeed = (): string => "s";
const newAiSeed = (): number => 1;
const { screen, render, press } = testScreen();

beforeEach(() => {
  made.length = 0;
});

async function mount(
  signedIn: boolean,
  fake = fakeEntitlements({ [STORED.refreshToken]: STORED.userId }),
  store = memoryStore(),
) {
  if (signedIn) await store.set(SESSION_KEY, JSON.stringify(STORED));
  const online: OnlineSetup = {
    auth: { url: "https://fake.supabase.test", anonKey: "fake-anon-key", fetch: fake.fetch },
    store,
    platform: "web",
    copy: () => {},
  };
  await render(
    <EntitledApp clock={clock} newSeed={newSeed} newAiSeed={newAiSeed} {...appGames} store={store} online={online} />,
  );
  await settle();
  return fake;
}

const FREE_NOTE = "only, 3 turns";

describe("the app with real entitlements (#686)", () => {
  it("makes no network request for a signed-out player, who is free", async () => {
    const fake = await mount(false);
    expect(screen.textContent).not.toContain(CHECKING);
    await press(ERA_1_FREE_BUTTON);
    expect(screen.textContent).toContain(FREE_NOTE);
    expect(fake.requests).toEqual([]);
  });

  it("with no online setup, the player is free", async () => {
    await render(<EntitledApp clock={clock} newSeed={newSeed} newAiSeed={newAiSeed} {...appGames} />);
    await press(ERA_1_FREE_BUTTON);
    expect(screen.textContent).toContain(FREE_NOTE);
  });

  it("an owner on this platform gets each game in full", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    await mount(true, fake);
    await press("Play against the AI");
    expect(screen.textContent).toContain(appGames.mapGame.note);
    expect(screen.textContent).not.toContain(FREE_NOTE);
  });

  it("an entitlement for another platform leaves a web player free", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [{ platform: "steam", source: "steam" }] });
    await mount(true, fake);
    await press(ERA_1_FREE_BUTTON);
    expect(screen.textContent).toContain(FREE_NOTE);
  });

  it("says it is checking while the rows load", async () => {
    const fake = fakeEntitlements();
    fake.hold();
    await mount(true, fake);
    expect(screen.textContent).toContain(CHECKING);
  });

  it("shows no readable Full Game tag until the check answers, so an owner never sees the free player's", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    const release = fake.hold();
    await mount(true, fake);
    // The tags keep their place, hidden and unread, so nothing moves when the answer comes.
    const tags = (): HTMLElement[] => [...screen.querySelectorAll<HTMLElement>(".home-tag")];
    expect(tags()).toHaveLength(2);
    for (const tag of tags()) {
      expect(tag.className).toContain("home-tag-pending");
      expect(tag.getAttribute("aria-hidden")).toBe("true");
    }
    release();
    await settle();
    expect(tags()).toHaveLength(0);
  });

  it("shows the tags plainly once the check says the player is free", async () => {
    const fake = fakeEntitlements();
    const release = fake.hold();
    await mount(true, fake);
    expect(screen.querySelector(".home-tag-pending")).not.toBeNull();
    release();
    await settle();
    const tags = [...screen.querySelectorAll<HTMLElement>(".home-tag")];
    expect(tags).toHaveLength(2);
    expect(tags.some((tag) => tag.className.includes("pending") || tag.hasAttribute("aria-hidden"))).toBe(false);
  });

  it("shows a failed check in words, on the home screen and the side picker, and Try again reads again", async () => {
    const fake = fakeEntitlements();
    fake.answerNext("throw");
    await mount(true, fake);
    expect(screen.textContent).toContain(CHECK_FAILED);
    await press(ERA_1_FREE_BUTTON);
    expect(screen.textContent).toContain(CHECK_FAILED);
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    await press(RETRY);
    expect(screen.textContent).not.toContain(CHECK_FAILED);
    await press("Back");
    await press("Play against the AI");
    expect(screen.textContent).toContain(appGames.mapGame.note);
  });

  it("shows a failed check on the Full Game offer a free player's tap opens (#1103)", async () => {
    const fake = fakeEntitlements();
    fake.answerNext("throw");
    await mount(true, fake);
    await press(`Play against the AI ${FULL_GAME_TAG}`);
    expect(screen.querySelector('section[aria-label="The Full Game"]')).not.toBeNull();
    expect(screen.textContent).toContain(CHECK_FAILED);
  });

  it("reads the rows after a sign-in on the online screen, so the next game is the owner's", async () => {
    const fake = await mount(false);
    await press("Play online");
    const type = async (value: string): Promise<void> => {
      const input = screen.querySelector("input")!;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      await act(async () => {
        set.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await act(async () => {
        input.form!.requestSubmit();
      });
      await settle();
    };
    await type("ana@example.com");
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    await type("123456");
    expect(fake.reads()).toHaveLength(1);
    await press("Back");
    await press("Play against the AI");
    expect(screen.textContent).toContain(appGames.mapGame.note);
  });
});

/** The result shows after the last era's scoring walk (#785): Escape skips the walk, then closes its total. */
async function walkScoring(): Promise<void> {
  for (
    let i = 0;
    i < 12 &&
    screen.querySelector('[data-testid="scoring-card"], [data-testid="scoring-total"], [data-testid="reveal-panel"]');
    i++
  )
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
}

describe("a saved Full Game against the AI survives an unknown or failed ownership check (W2)", () => {
  const SAVED: SavedAiGame = {
    v: 1,
    ruleset: firstDeckRuleset.id,
    game: "futureGame",
    human: "sae",
    tier: "hard",
    gameSeed: "s",
    aiSeed: 1,
    moves: [],
  };
  const tapContinue = async (fake: ReturnType<typeof fakeEntitlements>, store = memoryStore()) => {
    await saveAiGame(store, SAVED);
    await mount(true, fake, store);
    await press("Continue game");
    await settle();
    return store;
  };

  it("while the check is still running, tapping Continue game leaves the save", async () => {
    const fake = fakeEntitlements();
    fake.hold();
    const store = await tapContinue(fake);
    expect(await readSavedGame(store)).toEqual(SAVED);
  });

  it("after the check failed, tapping Continue game leaves the save", async () => {
    const fake = fakeEntitlements();
    fake.answerNext("throw");
    const store = await tapContinue(fake);
    expect(await readSavedGame(store)).toEqual(SAVED);
  });

  it("once the check says the player is free, the save they cannot open is cleared", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [] });
    const store = await tapContinue(fake);
    expect(await readSavedGame(store)).toBeNull();
  });

  it("a signed-out player's Full Game save is kept, as their ownership is not known", async () => {
    const store = memoryStore();
    await saveAiGame(store, SAVED);
    await mount(false, fakeEntitlements(), store);
    await press("Continue game");
    await settle();
    expect(await readSavedGame(store)).toEqual(SAVED);
  });

  it("an owner's save is kept", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    const store = await tapContinue(fake);
    expect(await readSavedGame(store)).toEqual(SAVED);
  });
});

describe("an answer that arrives while a game runs (#686)", () => {
  const picker = async (game: VsAiGame, ai = standInAi()) => {
    await render(<VsAiScreen clock={clock} newSeed={newSeed} newAiSeed={newAiSeed} makeAi={ai.makeAi} game={game} />);
    return ai;
  };
  const free = playerGames(appGames, false).vsAi!;
  const full = playerGames(appGames, true).vsAi!;

  it("never restarts it, and a player now known to own the game sees no offer at its end", async () => {
    const ai = await picker(free);
    await press("Play as LIO");
    expect(made).toHaveLength(1);
    await picker(full, ai);
    expect(made).toHaveLength(1);
    await act(() => playOut(made[0]!, ai));
    await walkScoring();
    expect(screen.textContent).toContain("Game over: ");
    expect(screen.textContent).not.toContain(OFFER_TEXT);
    // New game then starts the game this player now has.
    await press("New game");
    expect(screen.textContent).toContain(full.note);
  }, 60_000);

  it("a full game keeps running, with no offer, when the player stops being an owner (sign-out)", async () => {
    const ai = await picker(full);
    await press("Play as LIO");
    await picker(free, ai);
    expect(made).toHaveLength(1);
    expect(made[0]!.getSnapshot().frame!.view.public.turns).toBeGreaterThan(3);
    expect(screen.textContent).not.toContain(OFFER_TEXT);
  });
});
