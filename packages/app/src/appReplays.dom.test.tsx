// @vitest-environment happy-dom
// The home menu's Replays entry through the whole app (docs/design/screen-layout.md, "Home menu screens"): Replays
// opens the list, Watch replay opens the replay viewer exactly as a watch link does (the same WatchScreen, with the
// anon-key replay loader), and Back from the viewer comes back to the list; with no online play in the build, the
// screen says so. The watch screen is stood in for, so the test reads exactly what the App gives it.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import type { SignIn } from "./online/signIn.ts";
import { NOT_SET_UP } from "./online/SignInView.tsx";
import { OTHER, PLAYER, TOKEN, createFakeLobby } from "./online/test/fakeLobby.ts";
import type { WatchScreenProps } from "./online/watch/WatchScreen.tsx";
import { memoryStore } from "./platform/storage.ts";
import { settle, testScreen } from "./test/screen.ts";
import { ReplaysScreen, WatchRoute } from "./lazyScreens.tsx";
import { preloadOnly } from "./test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(ReplaysScreen, WatchRoute));

const given: WatchScreenProps[] = [];
vi.mock("./online/watch/WatchScreen.tsx", () => ({
  WatchScreen: (props: WatchScreenProps) => {
    given.push(props);
    return (
      <button type="button" onClick={props.onBack}>
        {`Viewer for ${props.matchId}`}
      </button>
    );
  },
}));

const { screen, render, press } = testScreen();

const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime();

// One snapshot object, as the real sign-in session keeps until it changes (useSyncExternalStore needs that).
const SIGNED_IN = { kind: "signedIn", userId: PLAYER, busy: false, refusal: null } as const;
const signIn = {
  getSnapshot: () => SIGNED_IN,
  subscribe: () => () => {},
  start: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  accessToken: () => Promise.resolve(TOKEN),
} as unknown as SignIn;

const ROW = {
  match_id: "finished-1",
  lio_player: PLAYER,
  sae_player: OTHER,
  status: { kind: "over", winner: "lio", reason: "victoryPoints" },
  updated_at: NOW - 1000,
  ranked: false,
};

const app = (online?: OnlineSetup) => (
  <App clock={() => NOW} newSeed={() => "s"} newAiSeed={() => 1} {...(online ? { online } : {})} signIn={signIn} />
);

describe("the home menu's Replays", () => {
  it("lists the finished game, opens it in the watch link's viewer, and Back returns to the list", async () => {
    const fake = createFakeLobby();
    const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
    fake.answerNext({ status: 200, body: [ROW] });
    await render(app(online));
    await press("Replays");
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(screen.querySelector("li")?.textContent).toContain("You played LIO. Game over: you won. Ended today");

    await press("Watch replay");
    const watched = given.at(-1)!;
    expect(watched.matchId).toBe("finished-1");
    expect(watched.auth).toBe(online.auth);
    // The replay is asked for as a watch link asks: no sign-in, the anon key as bearer.
    fake.answerNext({ status: 404, body: {} });
    expect(await watched.loadReplay!("finished-1")).toBeNull();
    expect(fake.requests.at(-1)?.headers.Authorization).toBe(`Bearer ${fake.endpoint.anonKey}`);

    fake.answerNext({ status: 200, body: [ROW] });
    await press("Viewer for finished-1");
    await settle();
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(screen.querySelectorAll("li")).toHaveLength(1);

    await press("Back");
    expect(screen.querySelector("h1")?.textContent).toBe("Terminal Dusk");
  });

  it("with no online play in the build, says so, as Play online does", async () => {
    await render(app());
    await press("Replays");
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(screen.textContent).toContain(NOT_SET_UP);
  });
});
