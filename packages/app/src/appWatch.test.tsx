// What the watch link's screen is handed (#768): the same display data the online screen gets, the game's country
// points among it. The watch screen is stood in for, so the test reads exactly what the App gives it.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { appGames } from "./appGames.ts";
import { pointsOf } from "./displayText.ts";
import type { WatchScreenProps } from "./online/watch/WatchScreen.tsx";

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

  it("is handed no points when the app has no game, as the online screen is", () => {
    renderToString(<App {...props} />);
    expect(given.at(-1)!.play.points).toBeUndefined();
  });
});
