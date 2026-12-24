// @vitest-environment happy-dom
// Continue game (docs/design/screen-layout.md, "Home menu screens"): the online games waiting on your move, newest
// first, and the last unfinished game against the AI saved on this device; choosing one opens it; else "Nothing to
// continue".
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { playerGames } from "../App.tsx";
import { appGames } from "../appGames.ts";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import type { SignIn, SignInSnapshot } from "../online/signIn.ts";
import { OTHER, PLAYER, TOKEN, createFakeLobby } from "../online/test/fakeLobby.ts";
import { memoryStore } from "../platform/storage.ts";
import { REMOVE_SAVED } from "../refusalText.ts";
import { settle, testScreen } from "../test/screen.ts";
import { SAVED_AI_GAME_KEY, saveAiGame } from "../vsAi/savedGame.ts";
import { readSavedGame } from "../vsAi/test/readSavedGame.ts";
import type { SavedAiGame } from "../vsAi/savedGame.ts";
import { ContinueScreen, entryOfSave } from "./ContinueScreen.tsx";
import { AI_OTHER_RULES, NOTHING_TO_CONTINUE, ONLINE_FAILED, ONLINE_SIGNED_OUT } from "./ContinueView.tsx";

const { screen, render, press, button } = testScreen();

const SAVED: SavedAiGame = {
  v: 1,
  ruleset: firstDeckRuleset.id,
  game: "futureGame",
  human: "sae",
  tier: "hard",
  gameSeed: "s",
  aiSeed: 1,
  moves: [],
};
const owner = playerGames(appGames, true);
const free = playerGames(appGames, false);

function signedIn(): SignIn {
  const snapshot: SignInSnapshot = { kind: "signedIn", userId: PLAYER, busy: false, refusal: null };
  return {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    start: () => Promise.resolve(),
    signOut: () => Promise.resolve(),
    accessToken: () => Promise.resolve(TOKEN),
  } as unknown as SignIn;
}

const clock = (lio: number | null, sae: number | null) => ({
  rule: "lossOnTime",
  days: 3,
  deadlines: { lio, sae },
  graceUsed: { lio: false, sae: false },
});
const row = (matchId: string, updatedAt: number, over: Record<string, unknown> = {}) => ({
  match_id: matchId,
  lio_player: PLAYER,
  sae_player: OTHER,
  status: { kind: "active" },
  updated_at: updatedAt,
  ranked: false,
  ...over,
});

type Opened = { online: string[]; ai: [SavedAiGame, string][]; back: number };

async function mount(
  options: {
    store?: ReturnType<typeof memoryStore>;
    online?: OnlineSetup;
    signIn?: SignIn;
    games?: typeof owner;
    clearUnopenable?: boolean;
  } = {},
): Promise<Opened> {
  const opened: Opened = { online: [], ai: [], back: 0 };
  await render(
    <ContinueScreen
      store={options.store}
      online={options.online}
      signIn={options.signIn}
      games={options.games ?? owner}
      {...(options.clearUnopenable === undefined ? {} : { clearUnopenable: options.clearUnopenable })}
      onOpenOnline={(id) => opened.online.push(id)}
      onContinueAi={(saved, entry) => opened.ai.push([saved, entry])}
      onBack={() => opened.back++}
    />,
  );
  await settle();
  return opened;
}

function onlineWith(body: unknown): { online: OnlineSetup; signIn: SignIn } {
  const fake = createFakeLobby();
  fake.answerNext({ status: 200, body });
  return { online: { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} }, signIn: signedIn() };
}

describe("Continue game with nothing to continue", () => {
  it("says there is nothing to continue, with Back to the home menu", async () => {
    const opened = await mount({ store: memoryStore() });
    expect(screen.querySelector("h1")?.textContent).toBe("Continue game");
    expect(screen.textContent).toContain(NOTHING_TO_CONTINUE);
    await press("Back");
    expect(opened.back).toBe(1);
  });

  it("says so too when signed in with no game waiting on your move", async () => {
    await mount({ store: memoryStore(), ...onlineWith([row("m-theirs", 5, { clock: clock(null, 9) })]) });
    expect(screen.textContent).toContain(NOTHING_TO_CONTINUE);
    expect(button("Open")).toBeUndefined();
  });
});

describe("the unfinished game against the AI", () => {
  it("names the saved game, your side and the AI's difficulty, and Continue opens it on its entry", async () => {
    const store = memoryStore();
    await saveAiGame(store, SAVED);
    const opened = await mount({ store });
    expect(screen.textContent).toContain("The 1991 to 2027 game. You play SAE. AI difficulty: Hard.");
    expect(screen.textContent).not.toContain(NOTHING_TO_CONTINUE);
    await press("Continue");
    expect(opened.ai).toHaveLength(1);
    expect(opened.ai[0]?.[1]).toBe("vsAiFuture");
    expect(opened.ai[0]?.[0].game).toBe("futureGame");
  });

  it("is not offered, and its save is cleared, when this player is no longer given that game", async () => {
    const store = memoryStore();
    await saveAiGame(store, SAVED);
    await mount({ store, games: free });
    expect(screen.textContent).toContain(NOTHING_TO_CONTINUE);
    expect(await readSavedGame(store)).toBeNull();
  });

  it("keeps the save, and offers nothing, while what the player owns is not known (W2)", async () => {
    const store = memoryStore();
    await saveAiGame(store, SAVED);
    await mount({ store, games: free, clearUnopenable: false });
    expect(screen.textContent).toContain(NOTHING_TO_CONTINUE);
    expect(await readSavedGame(store)).toEqual(SAVED);
  });

  it("a free player's saved free game opens on the free game's entry", () => {
    expect(entryOfSave({ ...SAVED, game: "freeMapGame" }, free)).toBe("vsAi");
    expect(entryOfSave({ ...SAVED, game: "freeMapGame" }, owner)).toBe("vsAiFree");
    expect(entryOfSave({ ...SAVED, game: "mapGame" }, owner)).toBe("vsAi");
  });
});

describe("a game against the AI saved before the rules changed", () => {
  const OLD: SavedAiGame = { ...SAVED, ruleset: "rules-before" };
  const stored = async (over: Partial<Parameters<typeof mount>[0]> = {}) => {
    const store = memoryStore();
    await saveAiGame(store, OLD);
    return { store, opened: await mount({ store, ...over }) };
  };

  it("says so plainly, offers no Continue, and keeps the save", async () => {
    const { store, opened } = await stored();
    expect(screen.textContent).toContain(AI_OTHER_RULES);
    expect(screen.textContent).not.toContain(NOTHING_TO_CONTINUE);
    expect(button("Continue")).toBeUndefined();
    expect(opened.ai).toEqual([]);
    expect(await store.get(SAVED_AI_GAME_KEY)).toBe(JSON.stringify(OLD));
  });

  it("says so, and keeps the save, for a player who is not given that game too", async () => {
    const { store } = await stored({ games: free });
    expect(screen.textContent).toContain(AI_OTHER_RULES);
    expect(await store.get(SAVED_AI_GAME_KEY)).not.toBeNull();
  });

  it("goes only when the player removes it, and the keyboard moves to Back", async () => {
    const { store } = await stored();
    await press(REMOVE_SAVED);
    await settle();
    expect(await store.get(SAVED_AI_GAME_KEY)).toBeNull();
    expect(screen.textContent).toContain(NOTHING_TO_CONTINUE);
    expect(document.activeElement?.textContent).toBe("Back");
  });
});

describe("the online games waiting on your move", () => {
  it("lists only the active games waiting on you, newest first, and Open opens one", async () => {
    const body = [
      row("m-new", 9, { clock: clock(500, null), ranked: true }),
      row("m-theirs", 8, { clock: clock(null, 500) }),
      row("m-over", 7, { status: { kind: "over", winner: "lio", reason: "vp" }, clock: clock(500, null) }),
      row("m-old", 3, { lio_player: OTHER, sae_player: PLAYER, clock: clock(null, 400) }),
    ];
    const opened = await mount({ store: memoryStore(), ...onlineWith(body) });
    const items = [...screen.querySelectorAll("li")].map((li) => li.querySelector("span")?.textContent);
    expect(items).toEqual(["You play LIO, ranked. Your move.", "You play SAE. Your move."]);
    const opens = [...screen.querySelectorAll("button")].filter((b) => b.textContent === "Open");
    opens[1]!.click();
    expect(opened.online).toEqual(["m-old"]);
  });

  it("shows both parts: the online games and the game against the AI", async () => {
    const store = memoryStore();
    await saveAiGame(store, SAVED);
    await mount({ store, ...onlineWith([row("m-1", 1, { clock: clock(5, null) })]) });
    expect(button("Open")).toBeDefined();
    expect(button("Continue")).toBeDefined();
  });

  it("asks a signed-out player to sign in under Play online", async () => {
    const fake = createFakeLobby();
    const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
    const snapshot: SignInSnapshot = { kind: "email", busy: false, refusal: null };
    const signIn = { ...signedIn(), getSnapshot: () => snapshot } as unknown as SignIn;
    await mount({ online, signIn });
    expect(screen.textContent).toContain(ONLINE_SIGNED_OUT);
    expect(screen.textContent).toContain(NOTHING_TO_CONTINUE);
    expect(fake.requests).toEqual([]);
  });

  it("says the online games could not be read when the read fails", async () => {
    const fake = createFakeLobby();
    fake.answerNext({ status: 500, body: {} });
    const online: OnlineSetup = { auth: fake.endpoint, store: memoryStore(), platform: "web", copy: () => {} };
    await mount({ online, signIn: signedIn() });
    expect(screen.textContent).toContain(ONLINE_FAILED);
  });

  it("in a build with no online play, shows only the game against the AI", async () => {
    await mount({ store: memoryStore() });
    expect(screen.textContent).not.toContain(ONLINE_SIGNED_OUT);
  });
});
