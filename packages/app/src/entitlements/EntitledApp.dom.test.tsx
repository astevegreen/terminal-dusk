// @vitest-environment happy-dom
// The App fed from real entitlements (#686): mounted whole in a stand-in page (happy-dom), signed in or out against a
// fake Supabase. No request for a signed-out player, a failed check said in words, a sign-in followed by a read, and
// a running game that an answer arriving late never restarts.
import { act } from "react";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { appGames } from "../appGames.ts";
import { ERA_1_SHORT_BUTTON } from "@terminal-dusk/host/first-deck";
import { OFFER_BUTTON } from "../home/HomeScreen.tsx";
import { SESSION_KEY } from "../online/signIn.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import { STORED } from "../online/test/signInRig.ts";
import { memoryStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import type { VsAiSession } from "../vsAi/session.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { OFFER_TEXT } from "../home/FullGameOffer.tsx";
import { saveAiGame } from "../vsAi/savedGame.ts";
import { START_NEW } from "../vsAi/sidePicker.tsx";
import { readSavedGame, readSavedGames } from "../vsAi/test/readSavedGame.ts";
import type { SavedAiGame } from "../vsAi/savedGame.ts";
import { EntitledApp } from "./EntitledApp.tsx";
import { CHECKING, CHECK_FAILED, RETRY } from "./EntitlementNotice.tsx";
import { WEB_ROW, fakeEntitlements } from "./test/fakeEntitlements.ts";
import { VsAiScreen, TutorialScreen, OnlineScreen } from "../lazyScreens.tsx";
import { preloadOnly } from "../test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(VsAiScreen, TutorialScreen, OnlineScreen));

/** Every vs-AI session the screens have made, in order. The sessions are the real ones. */
const made = vi.hoisted((): VsAiSession[] => []);
vi.mock("../vsAi/workerAi.ts", () => ({ createWorkerAi: standInAi({ hold: true }).makeAi }));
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
const { screen, render, press, button } = testScreen();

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

const offerEntry = (): HTMLButtonElement | undefined => button(OFFER_BUTTON);

describe("the app with real entitlements (#686)", () => {
  it("makes no network request for a signed-out player, who is offered the Full Game", async () => {
    const fake = await mount(false);
    expect(screen.textContent).not.toContain(CHECKING);
    expect(offerEntry()).toBeDefined();
    await press("Play against the AI");
    expect(screen.textContent).toContain(appGames.mapGame.note);
    expect(fake.requests).toEqual([]);
  });

  it("with no online setup, the player is offered the Full Game", async () => {
    await render(<EntitledApp clock={clock} newSeed={newSeed} newAiSeed={newAiSeed} {...appGames} />);
    expect(offerEntry()).toBeDefined();
  });

  it("an owner on this platform is not offered it, and plays the same games", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    await mount(true, fake);
    expect(offerEntry()).toBeUndefined();
    await press("Play against the AI");
    expect(screen.textContent).toContain(appGames.mapGame.note);
  });

  it("an entitlement for another platform leaves a web player without the Full Game", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [{ platform: "steam", source: "steam" }] });
    await mount(true, fake);
    expect(offerEntry()).toBeDefined();
  });

  it("says it is checking while the rows load", async () => {
    const fake = fakeEntitlements();
    fake.hold();
    await mount(true, fake);
    expect(screen.textContent).toContain(CHECKING);
  });

  it("offers the Full Game only once the check says the player does not own it", async () => {
    const fake = fakeEntitlements();
    const release = fake.hold();
    await mount(true, fake);
    expect(offerEntry()).toBeUndefined();
    release();
    await settle();
    expect(offerEntry()).toBeDefined();
  });

  it("never offers it to an owner, before or after the check answers", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    const release = fake.hold();
    await mount(true, fake);
    expect(offerEntry()).toBeUndefined();
    release();
    await settle();
    expect(offerEntry()).toBeUndefined();
  });

  it("shows a failed check in words, on the home screen and the side picker, and Try again reads again", async () => {
    const fake = fakeEntitlements();
    fake.answerNext("throw");
    await mount(true, fake);
    expect(screen.textContent).toContain(`${CHECK_FAILED} AI games still play.`);
    await press(ERA_1_SHORT_BUTTON);
    expect(screen.textContent).toContain(CHECK_FAILED);
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    await press(RETRY);
    expect(screen.textContent).not.toContain(CHECK_FAILED);
    await press("Back");
    expect(offerEntry()).toBeUndefined();
  });

  it("shows a failed check on the Full Game offer too (#1103)", async () => {
    const fake = fakeEntitlements();
    fake.answerNext("throw");
    await mount(true, fake);
    await press(OFFER_BUTTON);
    expect(screen.querySelector('section[aria-label="The Full Game"]')).not.toBeNull();
    expect(screen.textContent).toContain(CHECK_FAILED);
  });

  it("reads the rows after a sign-in on the online screen, so an owner is no longer offered the Full Game", async () => {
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
    expect(offerEntry()).toBeUndefined();
  });
});

describe("a saved game against the AI, whatever the check of ownership says (W2)", () => {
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
  type Fake = ReturnType<typeof fakeEntitlements>;

  it.each<[string, boolean, (fake: Fake) => unknown]>([
    ["while the check is still running", true, (fake) => fake.hold()],
    ["after the check failed", true, (fake) => fake.answerNext("throw")],
    ["once the check says the player owns nothing", true, (fake) => fake.answerNext({ status: 200, body: [] })],
    ["for a signed-out player", false, () => {}],
    ["for an owner", true, (fake) => fake.answerNext({ status: 200, body: [WEB_ROW] })],
  ])("%s, it is kept and Continue opens it", async (_when, signedIn, prepare) => {
    const fake = fakeEntitlements();
    prepare(fake);
    const store = memoryStore();
    await saveAiGame(store, 0, SAVED);
    await mount(signedIn, fake, store);
    await press("Continue game");
    await settle();
    expect(await readSavedGame(store)).toEqual(SAVED);
    await press("Continue");
    expect(made).toHaveLength(1);
    expect(screen.textContent).toContain("You play SAE");
  });
});

describe("how many unfinished games against the AI are kept", () => {
  const startTwo = async (owner: boolean): Promise<(string | undefined)[]> => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: owner ? [WEB_ROW] : [] });
    const store = memoryStore();
    const moves = [{ side: "sae", decisionId: "d1", expectedSeq: 0, value: { kind: "yesNo", yes: true } }] as const;
    await saveAiGame(store, 0, {
      v: 1,
      ruleset: firstDeckRuleset.id,
      game: "futureGame",
      human: "sae",
      tier: "hard",
      gameSeed: "s",
      aiSeed: 1,
      moves,
    });
    await mount(true, fake, store);
    await press("Play against the AI");
    await press("Play as LIO");
    if (!owner) await press(START_NEW);
    return (await readSavedGames(store)).map(({ game }) => game);
  };

  it("an owner's new game is kept beside the last one, unasked", async () => {
    expect(await startTwo(true)).toEqual(["futureGame", "mapGame"]);
  });

  it("a free player is asked, and the new game takes its place", async () => {
    expect(await startTwo(false)).toEqual(["mapGame"]);
  });
});

describe("an answer that arrives while a game runs (#686)", () => {
  it("never restarts it", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    const release = fake.hold();
    await mount(true, fake);
    await press("Play against the AI");
    await press("Play as LIO");
    expect(made).toHaveLength(1);
    const running = made[0]!.getSnapshot().frame!.view.public.turns;
    expect(running).toBeGreaterThan(3);
    release();
    await settle();
    expect(made).toHaveLength(1);
    expect(screen.textContent).toContain("You play LIO");
    expect(screen.textContent).not.toContain(OFFER_TEXT);
  });

  it("never restarts a running tutorial", async () => {
    const fake = fakeEntitlements();
    fake.answerNext({ status: 200, body: [WEB_ROW] });
    const release = fake.hold();
    await mount(true, fake);
    await press("Tutorial");
    await settle();
    expect(made).toHaveLength(1);
    release();
    await settle();
    expect(fake.reads()).toHaveLength(1);
    expect(made).toHaveLength(1);
    expect(screen.querySelector(".tutorial-coach")).not.toBeNull();
  });
});
