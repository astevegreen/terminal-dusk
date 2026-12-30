// The test page behind continue.e2e.ts: the real Continue game screen over a fake server, a fake sign-in and a device
// store, so it can be measured in a browser at phone and desktop sizes. `?state=` picks `list` (the default: three
// online games waiting on the player's move, one ranked, and two saved games against the AI), `otherRules` (a saved game
// from before a rules change), `empty`, `failed` or `signedOut`. Open and Continue write what they open into the page.
import { createRoot } from "react-dom/client";
import { playerGames } from "../../src/App.tsx";
import { appGames } from "../../src/appGames.ts";
import { ContinueScreen } from "../../src/home/ContinueScreen.tsx";
import { memoryStore } from "../../src/platform/storage.ts";
import { saveAiGame } from "../../src/vsAi/savedGame.ts";
import { OTHER, PLAYER, fakeOnline, fakeSignIn, opened, pageState } from "../fakeOnline.ts";

const state = pageState();

/** Game `n`, waiting on the player: LIO in the even ones, SAE in the odd; the first is ranked. */
const row = (n: number) => {
  const lio = n % 2 === 0;
  return {
    match_id: `match-${n}`,
    lio_player: lio ? PLAYER : OTHER,
    sae_player: lio ? OTHER : PLAYER,
    status: { kind: "active" },
    updated_at: 1000 - n,
    ranked: n === 0,
    clock: {
      rule: "lossOnTime",
      days: 3,
      deadlines: { lio: lio ? 5000 : null, sae: lio ? null : 5000 },
      graceUsed: { lio: false, sae: false },
    },
  };
};

const body = state === "list" ? [0, 1, 2].map(row) : [];
const online = fakeOnline(state, body);
const signIn = fakeSignIn(state);

const store = memoryStore();
if (state === "list" || state === "otherRules") {
  await saveAiGame(store, 0, {
    v: 1,
    ruleset: state === "list" ? appGames.futureGame.ruleset.id : "rules-before",
    game: "futureGame",
    human: "sae",
    tier: "hard",
    gameSeed: "page-seed",
    aiSeed: 1,
    moves: [],
    savedAt: 2000,
  });
}
if (state === "list") {
  await saveAiGame(store, 1, {
    v: 1,
    ruleset: appGames.mapGame.ruleset.id,
    game: "mapGame",
    human: "lio",
    tier: "easy",
    gameSeed: "page-seed-2",
    aiSeed: 2,
    moves: [],
    savedAt: 1000,
  });
}

createRoot(document.getElementById("root")!).render(
  <ContinueScreen
    store={store}
    online={online}
    signIn={signIn}
    games={playerGames(appGames)}
    onOpenOnline={opened}
    onContinueAi={(_saved, entry) => opened(entry)}
    onBack={() => undefined}
  />,
);
