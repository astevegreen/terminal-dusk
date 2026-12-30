// What the watch link's screen is handed (#768): the same display data the online screen gets, the game's country
// points among it. The watch screen is stood in for, so the test reads exactly what the App gives it.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { appGames } from "./appGames.ts";
import { pointsOf } from "./displayText.ts";
import type { WatchScreenProps } from "./online/watch/WatchScreen.tsx";
import { WatchRoute } from "./lazyScreens.tsx";
import { preloadOnly } from "./test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(WatchRoute));

const given: WatchScreenProps[] = [];
vi.mock("./online/watch/WatchScreen.tsx", () => ({
  WatchScreen: (props: WatchScreenProps) => {
    given.push(props);
    return null;
  },
}));

const online = {
  auth: { url: "http://x.test", anonKey: "k", fetch: () => Promise.reject(new Error("offline")) },
} as never;
const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1, online, watch: "match-1" };

describe("a watch link's screen (#768)", () => {
  it("is handed the game's points, as the online screen is", () => {
    renderToString(<App {...props} game={appGames.game} />);
    const { points } = given.at(-1)!.play;
    expect(points).toBeDefined();
    const wanted = pointsOf(firstDeckRuleset);
    for (const card of firstDeckRuleset.cards) expect(points!(card.id)).toBe(wanted(card.id));
  });

  it("is handed a loadReplay that asks with no sign-in, only the public key (#811, criterion 13)", async () => {
    const sent: Record<string, string>[] = [];
    const fetch = (_url: string, init: { headers?: Record<string, string> }) => {
      sent.push(init.headers ?? {});
      return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    };
    const withFetch = { auth: { url: "http://x.test", anonKey: "k", fetch } } as never;
    renderToString(<App {...props} online={withFetch} />);
    const { loadReplay } = given.at(-1)!;
    expect(loadReplay).toBeDefined();
    expect(await loadReplay!("match-1")).toBeNull();
    expect(sent[0]).toMatchObject({ apikey: "k" });
    expect(sent[0]).not.toHaveProperty("Authorization");
  });

  it("is handed the app's Platform connection, for the lost connection notice", () => {
    const connection = { isOnline: () => true, subscribe: () => () => {} };
    renderToString(<App {...props} online={{ ...(online as object), connection } as never} />);
    expect(given.at(-1)!.connection).toBe(connection);
  });

  it("is handed no points when the app has no game, as the online screen is", () => {
    renderToString(<App {...props} />);
    expect(given.at(-1)!.play.points).toBeUndefined();
  });
});
