// The test page behind watchMap.e2e.ts (#768): the real app opened on a watch link, with the tests' fake Supabase in
// place of the server, holding one online game made on the six-region map as the server makes one. So watching runs in
// a browser from the link to the map, without the online stack. `?over` has LIO resign first, so the game is finished.
import { createRoot } from "react-dom/client";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { App } from "../../src/App.tsx";
import { appGames } from "../../src/appGames.ts";
import { memoryStore } from "../../src/platform/storage.ts";
import { ANON_KEY, createFakeSupabase, URL_BASE } from "../../src/transport/test/fakeSupabase.ts";

const config = { ...sixRegionMapConfig(), matchId: "watched-1" };
const fake = createFakeSupabase(firstDeckRuleset, config, "0123456789abcdef", {});
if (new URLSearchParams(location.search).has("over")) fake.commit({ player: config.players.lio, resign: true });

// `?replay` turns the replay function on (#811), `?replay=expired` makes it answer 410: a finished game's watch link.
const replay = new URLSearchParams(location.search).get("replay");
if (replay !== null) fake.replayRoute(replay === "expired" ? "expired" : "on");

const root = document.getElementById("root");
if (!root) throw new Error("the test page has no #root element");
createRoot(root).render(
  <App
    clock={() => Date.now()}
    newSeed={() => "watching-seed"}
    newAiSeed={() => 1}
    game={appGames.game}
    online={{
      auth: { url: URL_BASE, anonKey: ANON_KEY, fetch: fake.fetch },
      store: memoryStore(),
      platform: "web",
      copy: () => undefined,
    }}
    watch={config.matchId}
  />,
);
