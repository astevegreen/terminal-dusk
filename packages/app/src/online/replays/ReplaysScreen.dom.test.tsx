// @vitest-environment happy-dom
// The home menu's Replays screen (docs/design/screen-layout.md, "Home menu screens"): a signed-in player's finished
// online games with live replays, newest first, each opening the replay viewer; signed out, the sign-in steps; with
// none, a plain line. An owner of the Full Game sees their last 5 however old, and everyone, signed in or not, can
// open a replay file. Each test fails if that wiring is reverted.
import { REPLAY_KEEP_MS } from "@terminal-dusk/host";
import { describe, expect, it, vi } from "vitest";
import type { ReplayRecording } from "../../replay/recording.ts";
import { packReplay } from "../../replay/replayFile.ts";
import { acted, settle, testScreen } from "../../test/screen.ts";
import { memoryStore } from "../../platform/storage.ts";
import type { OnlineSetup } from "../OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../signIn.ts";
import { OTHER, PLAYER, TOKEN, createFakeLobby } from "../test/fakeLobby.ts";
import type { FakeLobby } from "../test/fakeLobby.ts";
import { OPEN_FAILED, OPEN_FILE } from "./OpenReplayFile.tsx";
import { ReplaysScreen } from "./ReplaysScreen.tsx";
import type { ReplaysScreenProps } from "./ReplaysScreen.tsx";

const { screen, render, button, press } = testScreen();

const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

function signInAs(snapshot: SignInSnapshot): SignIn & { started: number } {
  const signIn = {
    started: 0,
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    start: () => {
      signIn.started += 1;
      return Promise.resolve();
    },
    sendCode: () => Promise.resolve(),
    enterCode: () => Promise.resolve(),
    resendCode: () => Promise.resolve(),
    useOtherEmail: () => {},
    signOut: () => Promise.resolve(),
    accessToken: () => Promise.resolve(snapshot.kind === "signedIn" ? TOKEN : null),
  };
  return signIn;
}

const SIGNED_IN: SignInSnapshot = { kind: "signedIn", userId: PLAYER, busy: false, refusal: null };
const SIGNED_OUT: SignInSnapshot = { kind: "email", busy: false, refusal: null };

const row = (matchId: string, updatedAt: number, winner: "lio" | "sae") => ({
  match_id: matchId,
  lio_player: PLAYER,
  sae_player: OTHER,
  status: { kind: "over", winner, reason: "victoryPoints" },
  updated_at: updatedAt,
  ranked: false,
});

async function open(
  snapshot: SignInSnapshot,
  answer?: (fake: FakeLobby) => void,
  props: Partial<ReplaysScreenProps> = {},
) {
  const fake = createFakeLobby();
  answer?.(fake);
  const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
  const opened: string[] = [];
  const files: ReplayRecording[] = [];
  let back = 0;
  const signIn = signInAs(snapshot);
  await render(
    <ReplaysScreen
      online={online}
      signIn={signIn}
      clock={() => NOW}
      onOpen={(id) => opened.push(id)}
      onOpenFile={(recording) => files.push(recording)}
      onBack={() => (back += 1)}
      {...props}
    />,
  );
  await settle();
  return { fake, opened, files, signIn, back: () => back };
}

const rows = () => [...screen.querySelectorAll("li")].map((li) => li.textContent);

describe("signed in", () => {
  it("lists the finished games with live replays, newest first, each with its side, result and end", async () => {
    const { fake } = await open(SIGNED_IN, (f) =>
      f.answerNext({ status: 200, body: [row("newer", NOW - HOUR, "lio"), row("older", NOW - 50 * HOUR, "sae")] }),
    );
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(rows()).toEqual([
      "You played LIO. Game over: you won. Ended today Watch replay",
      "You played LIO. Game over: you lost. Ended 2 days ago Watch replay",
    ]);
    // It asked once, for the 5 days back from the app's clock, with the sign-in's token.
    expect(fake.requests).toHaveLength(1);
    expect(fake.requests[0]?.url).toContain(`updated_at=gte.${NOW - REPLAY_KEEP_MS}`);
    expect(fake.requests[0]?.headers.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it("Watch replay opens that game's replay", async () => {
    const { opened } = await open(SIGNED_IN, (f) =>
      f.answerNext({ status: 200, body: [row("newer", NOW - HOUR, "lio"), row("older", NOW - 50 * HOUR, "sae")] }),
    );
    const second = screen.querySelectorAll("li button")[1] as HTMLButtonElement;
    second.click();
    expect(opened).toEqual(["older"]);
  });

  it("with no finished games in the 5 days, says so plainly", async () => {
    await open(SIGNED_IN, (f) => f.answerNext({ status: 200, body: [] }));
    expect(screen.textContent).toContain("No finished online games in the last 5 days.");
    expect(screen.textContent).toContain("Replays are kept for 5 days after a game ends.");
    expect(rows()).toEqual([]);
  });

  it("when the server cannot be reached, says so and Try again asks again", async () => {
    const { fake } = await open(SIGNED_IN, (f) => f.answerNext("throw"));
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe(
      "Cannot reach the server. Check your connection and try again.",
    );
    fake.answerNext({ status: 200, body: [row("newer", NOW - HOUR, "lio")] });
    await press("Try again");
    expect(rows()).toHaveLength(1);
  });

  it("Back goes back", async () => {
    const { back } = await open(SIGNED_IN, (f) => f.answerNext({ status: 200, body: [] }));
    await press("Back");
    expect(back()).toBe(1);
  });
});

describe("an owner of the Full Game", () => {
  const OLD = NOW - 3 * REPLAY_KEEP_MS;

  it("sees their last 5 however old, and that they are kept", async () => {
    await open(
      SIGNED_IN,
      (f) => f.answerNext({ status: 200, body: [1, 2, 3, 4, 5, 6].map((n) => row(`old-${n}`, OLD - n, "lio")) }),
      { owns: true },
    );
    expect(rows()).toHaveLength(5);
    expect(screen.textContent).toContain("Your last 5 online replays are kept for as long as you own the game.");
  });

  it("with no finished games, is not told about 5 days", async () => {
    await open(SIGNED_IN, (f) => f.answerNext({ status: 200, body: [] }), { owns: true });
    expect(screen.textContent).toContain("No finished online games yet.");
    expect(screen.textContent).not.toContain("5 days");
  });

  it("while it is not known yet what they own, the list waits, so an owner never sees a short one", async () => {
    const { fake } = await open(SIGNED_IN, undefined, { checking: true });
    expect(fake.requests).toEqual([]);
    expect(screen.textContent).toContain("Loading your replays…");
  });
});

describe("a player without the Full Game", () => {
  it("is told under the list how long replays are kept, and what the Full Game keeps", async () => {
    await open(SIGNED_IN, (f) => f.answerNext({ status: 200, body: [row("newer", NOW - HOUR, "lio")] }));
    expect(screen.textContent).toContain("Replays are kept for 5 days after a game ends.");
    expect(screen.textContent).toContain("With the Full Game, your last 5 are kept for as long as you own it.");
  });
});

describe("Open a replay file", () => {
  // The one frame a file must have; the viewer has its own tests.
  const view = {
    public: { status: { kind: "active" } },
    sides: { lio: { hand: [], picks: [], knowledge: [] }, sae: { hand: [], picks: [], knowledge: [] } },
    counts: {},
    meta: { ruleset: "r", seedHash: "h", seq: 0 },
  };
  const recording = {
    matchId: "m-9",
    seedHash: "h",
    status: { kind: "over", winner: "lio", reason: "victoryPoints" },
    frames: [{ seq: 0, view, events: [] }],
  } as unknown as ReplayRecording;

  const choose = async (file: Blob): Promise<void> => {
    const input = screen.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await acted(() => input.dispatchEvent(new Event("change", { bubbles: true })));
  };

  it.each([
    ["signed out", SIGNED_OUT, {}],
    ["signed in", SIGNED_IN, {}],
    ["in a build with no online play", SIGNED_OUT, { online: undefined }],
  ])("%s, hands on the replay in the file", async (_, snapshot, props) => {
    const { files } = await open(snapshot, (f) => f.answerNext({ status: 200, body: [] }), props);
    expect(button(OPEN_FILE)).toBeDefined();
    await choose(await packReplay(recording));
    await vi.waitFor(() => expect(files).toEqual([recording]));
  });

  it("its button opens the device's file picker", async () => {
    await open(SIGNED_OUT);
    const picker = vi.fn();
    screen.querySelector<HTMLInputElement>('input[type="file"]')!.click = picker;
    await press(OPEN_FILE);
    expect(picker).toHaveBeenCalledOnce();
  });

  it("says in plain words when the file is not a replay, and opens nothing", async () => {
    const { files } = await open(SIGNED_OUT);
    await choose(new Blob(["not a replay"]));
    await vi.waitFor(() => expect(screen.querySelector('[role="alert"]')?.textContent).toBe(OPEN_FAILED.notReplay));
    expect(files).toEqual([]);
  });
});

describe("signed out", () => {
  it("says so and offers the email sign-in, as Play online does, and asks the server nothing", async () => {
    const { fake, signIn } = await open(SIGNED_OUT);
    expect(screen.querySelector("h1")?.textContent).toBe("Replays");
    expect(screen.textContent).toContain("Sign in to see the replays of your online games.");
    expect(screen.querySelector('input[name="email"]')).not.toBeNull();
    expect(button("Send code")).toBeDefined();
    expect(fake.requests).toEqual([]);
    expect(signIn.started).toBe(1);
  });
});
