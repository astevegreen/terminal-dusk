// @vitest-environment happy-dom
// The home menu's Settings screen (owner's design, 10 Dec 2026; docs/design/screen-layout.md "Home menu screens"):
// move speed, sound volume and the AI's default difficulty, kept between games, and the account items (sign out,
// delete account) only while signed in.
import { act } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { appGames } from "../appGames.ts";
import { SoundSettingsContext } from "../audio/soundControls.tsx";
import { SOUND_KEY, soundSettings } from "../audio/soundSettings.ts";
import { MoveSpeedContext } from "../game/movePlayer/SpeedControl.tsx";
import { SPEED_KEY, speedSettings } from "../game/movePlayer/moveSpeed.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import type { SignIn } from "../online/signIn.ts";
import { PLAYER, TOKEN, createFakeLobby } from "../online/test/fakeLobby.ts";
import { memoryStore } from "../platform/storage.ts";
import { settle, testScreen } from "../test/screen.ts";
import { TIER_KEY } from "../vsAi/difficulty.tsx";
import { SettingsScreen } from "../lazyScreens.tsx";
import { preloadOnly } from "../test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(SettingsScreen));

const { screen, render, button, press } = testScreen();
const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };
const audio = { setVolume: () => {}, setMuted: () => {}, play: () => {} } as never;

function account(signedIn: boolean) {
  const fake = createFakeLobby();
  const signOut = vi.fn(() => Promise.resolve());
  const signIn = {
    getSnapshot: () =>
      signedIn
        ? { kind: "signedIn", userId: PLAYER, busy: false, refusal: null }
        : { kind: "email", busy: false, refusal: null },
    subscribe: () => () => {},
    start: () => Promise.resolve(),
    signOut,
    accessToken: () => Promise.resolve(signedIn ? TOKEN : null),
  } as unknown as SignIn;
  const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
  return { fake, signOut, signIn, online };
}

async function mount(extra: { signedIn?: boolean } = {}) {
  const store = memoryStore();
  const sound = soundSettings(store, audio);
  const speed = speedSettings(store);
  const who = extra.signedIn === undefined ? undefined : account(extra.signedIn);
  await render(
    <SoundSettingsContext.Provider value={sound}>
      <MoveSpeedContext.Provider value={speed}>
        <App {...props} {...appGames} store={store} {...(who ? { online: who.online, signIn: who.signIn } : {})} />
      </MoveSpeedContext.Provider>
    </SoundSettingsContext.Provider>,
  );
  await settle();
  return { store, who };
}
const radio = (name: string): HTMLInputElement => {
  const label = [...screen.querySelectorAll("label")].find((l) => l.textContent === name);
  expect(label, `a "${name}" radio`).toBeDefined();
  return label!.querySelector("input")!;
};

describe("opening Settings", () => {
  it("is an entry on the home menu, opens the screen, and Back returns home", async () => {
    await mount();
    await press("Settings");
    expect(screen.querySelector("h1")!.textContent).toBe("Settings");
    await press("Back");
    expect(button("Play online")).toBeDefined();
    expect(button("Settings")).toBeDefined();
  });

  it("holds move speed, volume and the AI difficulty", async () => {
    await mount();
    await press("Settings");
    for (const name of ["Slow", "Normal", "Fast", "Instant", "Easy", "Medium", "Hard"]) radio(name);
    expect(screen.querySelector('input[type="range"]')).not.toBeNull();
  });
});

describe("settings are kept between games", () => {
  it("move speed", async () => {
    const { store } = await mount();
    await press("Settings");
    expect(radio("Normal").checked).toBe(true);
    await act(async () => radio("Fast").click());
    await settle();
    expect(await store.get(SPEED_KEY)).toBe("fast");
    expect(radio("Fast").checked).toBe(true);
  });

  it("volume", async () => {
    const { store } = await mount();
    await press("Settings");
    const slider = screen.querySelector<HTMLInputElement>('input[type="range"]')!;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      set.call(slider, "30");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await settle();
    expect(JSON.parse((await store.get(SOUND_KEY))!)).toMatchObject({ volume: 30 });
  });

  it("the AI difficulty, which the home panel then shows", async () => {
    const { store } = await mount();
    await press("Settings");
    await act(async () => radio("Hard").click());
    await settle();
    expect(await store.get(TIER_KEY)).toBe("hard");
    await press("Back");
    expect(screen.querySelector<HTMLInputElement>('input[name="ai-difficulty"]:checked')?.value).toBe("hard");
  });
});

describe("the account items", () => {
  it.each([
    ["with no online play", undefined],
    ["signed out", false],
  ])("are not shown %s", async (_when, signedIn) => {
    await mount(signedIn === undefined ? {} : { signedIn });
    await press("Settings");
    expect(button("Sign out")).toBeUndefined();
    expect(button("Delete my account")).toBeUndefined();
  });

  it("when signed in, Sign out signs the player out", async () => {
    const { who } = await mount({ signedIn: true });
    await press("Settings");
    await press("Sign out");
    expect(who!.signOut).toHaveBeenCalledOnce();
  });

  it("when signed in, a confirmed deletion signs the player out", async () => {
    const { who } = await mount({ signedIn: true });
    await press("Settings");
    who!.fake.answerNext({ status: 200, body: { ok: true } });
    await press("Delete my account");
    expect(who!.signOut).not.toHaveBeenCalled();
    await press("Yes, delete it for good");
    await settle();
    expect(who!.signOut).toHaveBeenCalledOnce();
  });
});
