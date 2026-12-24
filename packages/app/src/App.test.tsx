import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import {
  FIRST_DECK_NOTE,
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckConfig,
  firstDeckRuleset,
} from "@terminal-dusk/host/first-deck";
import { App, onlineRoute, tutorialRoute } from "./App.tsx";
import { Home } from "./home/HomeScreen.tsx";
import { button, treeOf } from "./online/test/screenTree.ts";
import { OnlineScreen, WatchRoute } from "./lazyScreens.tsx";
import { fakeTimers } from "./transport/test/remoteGame.ts";
import { createLocalMatch } from "./transport/localMatch.ts";
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";
import { preloadOnly } from "./test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(WatchRoute, OnlineScreen));

describe("App placeholder screen", () => {
  it("shows the game's name", () => {
    expect(renderToString(<App clock={() => 0} newSeed={() => "s"} newAiSeed={() => 1} />)).toContain("Terminal Dusk");
  });
});

describe("the home screen", () => {
  it('offers one button against the AI, first, which opens the "vsAi" screen (#439, #767)', () => {
    const picked: string[] = [];
    const tree = treeOf(<Home onPick={(screen) => picked.push(screen)} testMode />);
    // The base game comes first. It has the map (#767), so there is no second button for the map.
    expect(tree.buttons.map((b) => b.text)).toEqual([
      "Play against the AI",
      "Play 1991 to 2027",
      "Play the free game: The Thaw (Era 1)",
      "Tutorial",
      "Continue game",
      "Play online",
      "Replays",
      "Codex",
      "Settings",
      "Test mode",
    ]);
    button(tree, "Play against the AI").press();
    button(tree, "Play 1991 to 2027").press();
    button(tree, "Play the free game: The Thaw (Era 1)").press();
    button(tree, "Tutorial").press();
    expect(picked).toEqual(["vsAi", "vsAiFuture", "vsAiFree", "tutorial"]);
  });
});

describe("the tutorial route (#647)", () => {
  const seeds = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };
  it("opens the free edition when the App is given no entitlements", () => {
    expect(tutorialRoute(seeds).props.edition).toBe("free");
  });
  it("opens the full edition for an entitlement on the App's platform, and the free one for another platform's", () => {
    const owned = [{ platform: "web" as const, source: "checkout" }];
    expect(tutorialRoute({ ...seeds, entitlements: { owned, platform: "web" } }).props.edition).toBe("full");
    expect(tutorialRoute({ ...seeds, entitlements: { owned, platform: "ios" } }).props.edition).toBe("free");
  });
});

describe("the online route", () => {
  const game: VsAiGame = {
    ruleset: firstDeckRuleset,
    makeMatch: (seed, clock) => createLocalMatch(firstDeckRuleset, firstDeckConfig(), seed, clock),
    cardName: firstDeckCardName,
    cardQuestion: firstDeckCardQuestion,
    cardRules: () => "rules",
    cardAffiliation: () => undefined,
    note: FIRST_DECK_NOTE,
  };
  it("hands OnlineScreen the game's card names and questions, the clock, the timers and Back", () => {
    const clock = () => 0;
    const timers = fakeTimers();
    const onBack = () => {};
    const route = onlineRoute({ clock, game, timers }, onBack);
    expect(route.type).toBe(OnlineScreen);
    expect(route.props.label).toBe(firstDeckCardName);
    expect(route.props.question).toBe(firstDeckCardQuestion);
    expect(route.props.rules).toBe(game.cardRules);
    expect(route.props.clock).toBe(clock);
    expect(route.props.timers).toBe(timers);
    expect(route.props.onBack).toBe(onBack);
  });
  it("leaves the names and questions out when the app has no game, so OnlineScreen uses its default", () => {
    const route = onlineRoute({ clock: () => 0, timers: fakeTimers() }, () => {});
    expect(route.props.label).toBeUndefined();
    expect(route.props.question).toBeUndefined();
    expect(route.props.rules).toBeUndefined();
  });
});

describe("a watch link (O14)", () => {
  const online = {
    auth: { url: "http://x.test", anonKey: "k", fetch: () => Promise.reject(new Error("offline")) },
  } as never;
  const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };

  it("opens the watch screen, not the home screen, and needs no sign-in", () => {
    const out = renderToString(<App {...props} online={online} watch="match-1" />);
    expect(out).toContain("Watching");
    expect(out).not.toContain("Play against the AI");
    expect(out).not.toContain("Email address");
  });

  it("a build with no online setup shows the home screen", () => {
    expect(renderToString(<App {...props} watch="match-1" />)).toContain("Play against the AI");
  });
});
