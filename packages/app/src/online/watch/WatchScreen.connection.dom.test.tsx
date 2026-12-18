// @vitest-environment happy-dom
// WatchScreen hands the Platform's connection to its watch session: a spectator whose device is offline is told so.
import { describe, expect, it } from "vitest";
import { fakeConnection } from "../../platform/connection.ts";
import { testScreen } from "../../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { ANON_KEY, URL_BASE } from "../../transport/test/fakeSupabase.ts";
import { config, rig, settle } from "../../transport/test/remoteGame.ts";
import { CONNECTION_LOST } from "../gameText.ts";
import type { PlaySetup } from "../OnlineGameScreen.tsx";
import { WatchScreen } from "./WatchScreen.tsx";

const { screen, render } = testScreen();

async function shownWhen(online: boolean): Promise<boolean> {
  const r = rig();
  const play = {
    clock: () => 1,
    timers: r.timers,
    label: cardName,
    question: cardQuestion,
    affiliation: cardAffiliation,
  } as unknown as PlaySetup;
  const auth = { url: URL_BASE, anonKey: ANON_KEY, fetch: r.fake.fetch };
  await render(
    <WatchScreen
      auth={auth}
      matchId={config.matchId}
      play={play}
      connection={fakeConnection(online)}
      onBack={() => {}}
    />,
  );
  await settle();
  return [...screen.querySelectorAll("output")].some((n) => n.textContent === CONNECTION_LOST);
}

describe("WatchScreen's connection", () => {
  it("shows the lost connection notice while the device is offline", async () => {
    expect(await shownWhen(false)).toBe(true);
  });
  it("shows none while the device is online", async () => {
    expect(await shownWhen(true)).toBe(false);
  });
});
