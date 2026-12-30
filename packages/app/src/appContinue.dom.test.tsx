// @vitest-environment happy-dom
// The home menu's Continue game through the whole app (docs/design/screen-layout.md, "Home menu screens"): a game
// against the AI saved on the device opens where it stands, with no side picker (VsAiScreen.resume.dom.test.tsx shows
// New game then asks for a side); an online game waiting on the player's move opens that game; and a game played
// from the home menu is kept on the device, so there is one to continue. The AI and the online game screen are stood
// in for.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { appGames } from "./appGames.ts";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import type { SignIn } from "./online/signIn.ts";
import { OTHER, PLAYER, TOKEN, createFakeLobby } from "./online/test/fakeLobby.ts";
import { memoryStore } from "./platform/storage.ts";
import { settle, testScreen } from "./test/screen.ts";
import { saveAiGame } from "./vsAi/savedGame.ts";
import { readSavedGame } from "./vsAi/test/readSavedGame.ts";
import type { SavedAiGame } from "./vsAi/savedGame.ts";
import { VsAiScreen, OnlineScreen } from "./lazyScreens.tsx";
import { preloadOnly } from "./test/preloadOnly.ts";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(VsAiScreen, OnlineScreen));

vi.mock("./vsAi/workerAi.ts", async () => {
  const { standInAi } = await import("./vsAi/test/standInAi.ts");
  return { createWorkerAi: standInAi({ hold: true }).makeAi };
});
const openedOnline: string[] = [];
vi.mock("./online/OnlineGameScreen.tsx", async (original) => ({
  ...(await original<typeof import("./online/OnlineGameScreen.tsx")>()),
  OnlineGameFlow: ({ matchId }: { matchId: string }) => {
    openedOnline.push(matchId);
    return <p>{`Online game ${matchId}`}</p>;
  },
}));

const { screen, render, press, button } = testScreen();

const SIGNED_IN = { kind: "signedIn", userId: PLAYER, busy: false, refusal: null } as const;
const signIn = {
  getSnapshot: () => SIGNED_IN,
  subscribe: () => () => {},
  start: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  accessToken: () => Promise.resolve(TOKEN),
} as unknown as SignIn;

const SAVED: SavedAiGame = {
  v: 1,
  ruleset: firstDeckRuleset.id,
  game: "freeMapGame",
  human: "sae",
  tier: "hard",
  gameSeed: "continue-seed-c3",
  aiSeed: 2,
  moves: [],
};

const app = (store: ReturnType<typeof memoryStore>, online?: OnlineSetup) => (
  <App
    clock={() => 1_700_000_000_000}
    newSeed={() => "fresh-seed-d4"}
    newAiSeed={() => 1}
    freeMapGame={appGames.freeMapGame}
    store={store}
    {...(online ? { online, signIn } : {})}
  />
);

describe("the home menu's Continue game", () => {
  it("opens the saved game against the AI where it stands, with no side picker", async () => {
    const store = memoryStore();
    await saveAiGame(store, 0, SAVED);
    await render(app(store));
    await press("Continue game");
    await settle();
    await press("Continue");
    expect(button("Play as LIO")).toBeUndefined();
    expect(screen.textContent).toContain("You play SAE");
  });

  it("opens an online game waiting on the player's move", async () => {
    const fake = createFakeLobby();
    const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
    const waiting = {
      match_id: "m-waiting",
      lio_player: PLAYER,
      sae_player: OTHER,
      status: { kind: "active" },
      updated_at: 5,
      ranked: false,
      clock: { rule: "lossOnTime", days: 3, deadlines: { lio: 500, sae: null }, graceUsed: { lio: false, sae: false } },
    };
    fake.answerNext({ status: 200, body: [waiting] });
    await render(app(memoryStore(), online));
    await press("Continue game");
    await settle();
    await press("Open");
    expect(openedOnline.at(-1)).toBe("m-waiting");
    expect(screen.textContent).toContain("Online game m-waiting");
  });

  it("keeps a game started from the home menu on the device", async () => {
    const store = memoryStore();
    await render(app(store));
    await press("Play a short game: The Thaw (Era 1)");
    await press("Play as LIO");
    const saved = await readSavedGame(store);
    expect(saved?.game).toBe("freeMapGame");
    expect(saved?.human).toBe("lio");
  });
});
