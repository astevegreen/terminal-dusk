// @vitest-environment happy-dom
// The lost connection notice on the online game screen (#1167): shown while the device is offline or polls keep
// failing, cleared once the device is online and a poll succeeds. The game is the real one over the fake Supabase;
// the connection is the fake Platform part.
import { describe, expect, it } from "vitest";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { fakeConnection, webConnection } from "../platform/connection.ts";
import { Shown } from "./OnlineGameScreen.tsx";
import type { PlaySetup } from "./OnlineGameScreen.tsx";
import { onlineRig, poll } from "./test/onlineRig.ts";

const { screen, render } = testScreen();
const play = { label: cardName, question: cardQuestion, affiliation: cardAffiliation } as unknown as PlaySetup;
const NOTICE = "Connection lost. Trying again…";
const notices = (): string[] =>
  [...screen.querySelectorAll("[role=status]")].map((n) => n.textContent ?? "").filter((t) => t === NOTICE);

async function started(online = true) {
  const connection = fakeConnection(online);
  const r = onlineRig("alice", { clock: null }, false, connection);
  await poll(r);
  const draw = () => render(<Shown game={r.game} play={play} onBack={() => {}} />);
  await draw();
  return { r, connection, draw };
}

describe("the lost connection notice (#1167)", () => {
  it("shows nothing while the connection is fine", async () => {
    const { r } = await started();
    expect(r.game.getSnapshot().connectionLost ?? false).toBe(false);
    expect(notices()).toEqual([]);
  });

  it("shows the notice when the device goes offline, and clears it once online and a poll succeeds", async () => {
    const { r, connection, draw } = await started();
    connection.set(false);
    await draw();
    expect(notices()).toEqual([NOTICE]);
    connection.set(true);
    await poll(r);
    await draw();
    expect(notices()).toEqual([]);
  });

  it("shows the notice at once when the screen opens offline", async () => {
    const { draw } = await started(false);
    await draw();
    expect(notices()).toEqual([NOTICE]);
  });

  it("shows the notice after polls keep failing, and keeps it after coming back online until a poll succeeds", async () => {
    const { r, connection, draw } = await started();
    r.fake.failNext(500);
    await poll(r);
    expect(r.game.getSnapshot().connectionLost ?? false).toBe(false);
    r.fake.failNext(500);
    await poll(r);
    await draw();
    expect(notices()).toEqual([NOTICE]);
    connection.set(false);
    connection.set(true);
    await draw();
    expect(notices()).toEqual([NOTICE]);
    await poll(r);
    await draw();
    expect(notices()).toEqual([]);
  });

  it("has no tappable control of its own", async () => {
    const { connection, draw } = await started();
    const before = screen.querySelectorAll("button").length;
    connection.set(false);
    await draw();
    expect(screen.querySelectorAll("button")).toHaveLength(before);
  });
});

describe("the web connection", () => {
  it("reads navigator.onLine and passes the browser's events on, until stopped", () => {
    const handlers = new Map<string, () => void>();
    const win = {
      navigator: { onLine: true },
      addEventListener: (type: string, fn: () => void) => void handlers.set(type, fn),
      removeEventListener: (type: string) => void handlers.delete(type),
    };
    const connection = webConnection(win);
    const seen: boolean[] = [];
    const stop = connection.subscribe((online) => seen.push(online));
    expect(connection.isOnline()).toBe(true);
    handlers.get("offline")?.();
    win.navigator.onLine = false;
    expect(connection.isOnline()).toBe(false);
    handlers.get("online")?.();
    expect(seen).toEqual([false, true]);
    stop();
    expect(handlers.size).toBe(0);
  });
});
