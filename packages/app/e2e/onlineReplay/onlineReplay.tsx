// The test page behind onlineReplay.e2e.ts (#811): the real OnlineGameFlow for LIO on the tests' fake Supabase, holding
// a finished six-region game (SAE has resigned). `?replay` turns the fake's replay function on; without it the
// function answers 404, so the game over panel has no See the replay.
import { createRoot } from "react-dom/client";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { appGames } from "../../src/appGames.ts";
import { OnlineGameFlow } from "../../src/online/OnlineGameScreen.tsx";
import { replayLoader } from "../../src/online/replayHttp.ts";
import { realTimers } from "../../src/online/timers.ts";
import type { FetchLike } from "../../src/transport/remoteHttp.ts";
import { ANON_KEY, createFakeSupabase, URL_BASE } from "../../src/transport/test/fakeSupabase.ts";

const config = { ...sixRegionMapConfig(), matchId: "online-1" };
const TOKEN = "token-lio";
const fake = createFakeSupabase(firstDeckRuleset, config, "0123456789abcdef", { [TOKEN]: config.players.lio });
fake.commit({ player: config.players.sae, resign: true });
if (new URLSearchParams(location.search).has("replay")) fake.replayRoute("on");

// The fake does not serve the match row's clock read; answer it as a game with no deadlines.
const fetch: FetchLike = (url, init) =>
  url.includes("/rest/v1/match?") && url.includes("select=clock")
    ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([{ clock: null }]) })
    : fake.fetch(url, init);

const auth = { url: URL_BASE, anonKey: ANON_KEY, fetch };
const signIn = { accessToken: () => Promise.resolve(TOKEN) } as never;
const game = appGames.game;
const play = {
  clock: () => Date.now(),
  timers: realTimers,
  label: game.cardName,
  question: game.cardQuestion,
  rules: game.cardRules,
  affiliation: game.cardAffiliation,
  onHome: () => undefined,
};

const root = document.getElementById("root");
if (!root) throw new Error("the test page has no #root element");
createRoot(root).render(
  <OnlineGameFlow
    auth={auth}
    signIn={signIn}
    playerId={config.players.lio}
    matchId={config.matchId}
    play={play}
    onBack={() => undefined}
    loadReplay={replayLoader(auth, () => Promise.resolve(TOKEN))}
  />,
);
