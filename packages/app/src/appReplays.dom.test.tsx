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
import { packReplay } from "./replay/replayFile.ts";
import { SAVE_REPLAY } from "./replay/saveReplay.tsx";
import { acted, settle, testScreen } from "./test/screen.ts";
import { createVsAiSession } from "./vsAi/session.ts";
import { playOut } from "./vsAi/test/scriptedHuman.ts";
import { standInAi } from "./vsAi/test/standInAi.ts";
import { FileReplayRoute, ReplaysScreen, WatchRoute } from "./lazyScreens.tsx";
import { preloadOnly } from "./test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(ReplaysScreen, WatchRoute, FileReplayRoute));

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

const { screen, render, button, press } = testScreen();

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
    // The replay is asked for as a watch link asks: with no sign-in, only the public key.
    fake.answerNext({ status: 404, body: {} });
    expect(await watched.loadReplay!("finished-1")).toBeNull();
    const headers = fake.requests.at(-1)?.headers;
    expect(headers).toMatchObject({ apikey: fake.endpoint.anonKey });
    expect(headers).not.toHaveProperty("Authorization");

    fake.answerNext({ status: 200, body: [ROW] });
    await press("Viewer for finished-1");
    await settle();
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(screen.querySelectorAll("li")).toHaveLength(1);

    await press("Back");
    expect(screen.querySelector("h1")?.textContent).toBe("Terminal Dusk");
  });

  it("asks for an owner's older games too, whichever store they bought it in", async () => {
    const fake = createFakeLobby();
    const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
    fake.answerNext({ status: 200, body: [{ ...ROW, updated_at: 1 }] });
    const entitlements = { owned: [{ platform: "steam", source: "steam" } as const], platform: "web" as const };
    await render(
      <App
        clock={() => NOW}
        newSeed={() => "s"}
        newAiSeed={() => 1}
        online={online}
        signIn={signIn}
        entitlements={entitlements}
      />,
    );
    await press("Replays");
    expect(screen.querySelectorAll("li")).toHaveLength(1);
  });

  it("opens a replay file in the viewer with no account and no Save replay, and Close returns to the list", async () => {
    const standIn = standInAi();
    const session = createVsAiSession({
      human: "lio",
      gameSeed: "app-replay-file",
      aiSeed: 5,
      clock: () => NOW,
      makeAi: standIn.makeAi,
    });
    await playOut(session, standIn);
    await render(app());
    await press("Replays");
    const input = screen.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [await packReplay(session.replay()!)], configurable: true });
    await acted(() => input.dispatchEvent(new Event("change", { bubbles: true })));
    await vi.waitFor(() => expect(screen.querySelector(".replay-move")?.textContent).toMatch(/^Move 1 of \d+$/));
    expect(button(SAVE_REPLAY)).toBeUndefined();
    await acted(() =>
      [...screen.querySelectorAll<HTMLButtonElement>(".game-menu-body button")]
        .find((b) => b.textContent === "Close")!
        .click(),
    );
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
  });

  it("with no online play in the build, says so, as Play online does", async () => {
    await render(app());
    await press("Replays");
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(screen.textContent).toContain(NOT_SET_UP);
  });
});
