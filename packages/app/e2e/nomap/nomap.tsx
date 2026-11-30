// The test page behind the tests of the game screen's layout with no map (#412; narrow.e2e.ts, details.e2e.ts): the
// real app, given only the map-less first deck, so "Play against the AI" plays it. The app's own home buttons all
// start games on a map (#767), and so do new online games (#768); online games stored before then, and older replays,
// still draw this layout.
import { createRoot } from "react-dom/client";
import { App } from "../../src/App.tsx";
import { appGames } from "../../src/appGames.ts";

createRoot(document.getElementById("root")!).render(
  <App
    clock={() => Date.now()}
    newSeed={() => "no-map-seed"}
    newAiSeed={() => 1}
    game={appGames.game}
    entitlements={{ owned: [{ platform: "web", source: "test" }], platform: "web" }}
  />,
);
