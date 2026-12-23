// The test page behind screenThemes.e2e.ts (#784): a screen picked by `?view=`: `watchLoading` (the watch screen before
// its game loads), `emptyReplay` (a replay with no frames: its alert), or `around` (the page drawn around a game, in the
// era given by `&era=`: a stand-in game, the tutorial coach's markup and the Full Game offer, as the page draws them).
import { createRoot } from "react-dom/client";
import { themeOfPage } from "../../src/game/themes/eraTheme.ts";
import { LOADING_SNAPSHOT } from "../../src/online/OnlineGameScreen.tsx";
import { WatchView } from "../../src/online/watch/WatchView.tsx";
import { ReplayView } from "../../src/replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../../src/replay/recording.ts";
import { cardAffiliation, cardName, cardQuestion } from "../../src/testMode/fixture.ts";
import { FullGameOffer } from "../../src/tutorial/FullGameOffer.tsx";

const params = new URLSearchParams(location.search);
const view = params.get("view") ?? "watchLoading";
const none = (): void => {};
const display = { label: cardName, question: cardQuestion, affiliation: cardAffiliation };

function Around({ era }: Readonly<{ era: "era-1" | "era-2" | "era-3" }>) {
  const theme = themeOfPage({ view: { public: { era } } }, null);
  return (
    <main className="game-page" data-theme={theme}>
      <div className="game" data-theme={theme}>
        <p>Stand-in game</p>
      </div>
      <section className="tutorial-coach" aria-label="Coach">
        <div className="tutorial-coach-body">
          <p>Coach words</p>
        </div>
        <div className="tutorial-coach-actions">
          <button type="button">End coaching</button>
          <button type="button">Next</button>
        </div>
      </section>
      <FullGameOffer />
    </main>
  );
}

const empty = { matchId: "m", frames: [] } as unknown as ReplayRecording;
const era = params.get("era");
let shown = <WatchView snapshot={LOADING_SNAPSHOT} replay={null} {...display} onBack={none} />;
if (view === "emptyReplay") shown = <ReplayView recording={empty} {...display} onClose={none} index={0} onGo={none} />;
if (view === "around") shown = <Around era={era === "era-2" || era === "era-3" ? era : "era-1"} />;
createRoot(document.getElementById("root")!).render(shown);
