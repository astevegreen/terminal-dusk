// @vitest-environment happy-dom
// The lost connection notice on the watch screen: a spectator whose device is offline, or whose polls keep failing,
// is told so, in the words the player's screen uses (#1167), instead of looking at a frozen board. The game is a real
// watch session over the fake Supabase; the connection is the fake Platform part.
import { describe, expect, it } from "vitest";
import { fakeConnection } from "../../platform/connection.ts";
import { testScreen } from "../../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { ANON_KEY, URL_BASE } from "../../transport/test/fakeSupabase.ts";
import { config, POLL_MS, rig, settle } from "../../transport/test/remoteGame.ts";
import { CONNECTION_LOST } from "../gameText.ts";
import type { OnlineGameSnapshot } from "../onlineGame.ts";
import { createWatchGame } from "./watchGame.ts";
import { WatchView } from "./WatchView.tsx";

const { screen, render } = testScreen();
const base = { label: cardName, question: cardQuestion, affiliation: cardAffiliation, onBack: () => undefined };
const notices = (): string[] =>
  [...screen.querySelectorAll("output")].map((n) => n.textContent ?? "").filter((t) => t === CONNECTION_LOST);

async function watching(online = true) {
  const r = rig();
  const connection = fakeConnection(online);
  const game = createWatchGame({
    url: URL_BASE,
    anonKey: ANON_KEY,
    matchId: config.matchId,
    fetch: r.fake.fetch,
    now: () => 1,
    label: cardName,
    pollMs: POLL_MS,
    timers: r.timers,
    connection,
  });
  await settle();
  const draw = () => render(<WatchView snapshot={game.getSnapshot()} replay={null} {...base} />);
  return { r, connection, game, draw };
}

describe("the watch screen's lost connection notice", () => {
  it("shows nothing while the connection is fine", async () => {
    const { game, draw } = await watching();
    expect(game.getSnapshot().turn).not.toBe("loading");
    await draw();
    expect(notices()).toEqual([]);
  });

  it("shows the notice on the live board when the device goes offline, and clears it once online and a poll succeeds", async () => {
    const { r, connection, draw } = await watching();
    connection.set(false);
    await draw();
    expect(notices()).toEqual([CONNECTION_LOST]);
    expect(screen.textContent).toContain("Watching");
    connection.set(true);
    r.timers.fire();
    await settle();
    await draw();
    expect(notices()).toEqual([]);
  });

  it("shows the notice when polls keep failing", async () => {
    const { r, draw } = await watching();
    r.fake.failNext(500);
    r.timers.fire();
    await settle();
    r.fake.failNext(500);
    r.timers.fire();
    await settle();
    await draw();
    expect(notices()).toEqual([CONNECTION_LOST]);
  });

  it("shows it before the first board has arrived, beside the Watching line", async () => {
    const loading: OnlineGameSnapshot = {
      frame: null,
      log: [],
      era: null,
      turn: "loading",
      deadline: null,
      refusal: null,
      signedOut: false,
      connectionLost: true,
    };
    await render(<WatchView snapshot={loading} replay={null} {...base} />);
    expect(notices()).toEqual([CONNECTION_LOST]);
    expect(screen.textContent).toContain("Loading the game");
  });

  it("adds no button of its own", async () => {
    const { connection, draw } = await watching();
    await draw();
    const before = screen.querySelectorAll("button").length;
    connection.set(false);
    await draw();
    expect(screen.querySelectorAll("button")).toHaveLength(before);
  });
});
