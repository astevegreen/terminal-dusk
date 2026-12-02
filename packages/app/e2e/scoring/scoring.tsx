// The test page behind scoringWalk.e2e.ts (#777): the real game-against-the-AI view on a real frame of the six-region
// game (../vsAiPage.tsx), to which `window.scoringPage.score()` brings a new frame holding an era's scoring: one
// regionScored for each region of the map's scoring order (points of the test's making), each followed by the
// scoreChanged that moved the track.
import type { GameEvent, PublicState } from "@terminal-dusk/engine";
import { mountVsAiPage } from "../vsAiPage.tsx";

export type ScoringPage = {
  /** The new frame with the era's scoring; `over` makes it a game that the scoring ends. */
  score: (over?: boolean) => void;
};

const view = mountVsAiPage();

const page: ScoringPage = {
  score: (over = false) => {
    const snapshot = view.snapshot();
    const frame = snapshot.frame ?? view.start;
    const regions = frame.view.public.map?.scoring?.regions ?? [];
    let track = 0;
    const events: GameEvent[] = [];
    regions.forEach(({ region }, i) => {
      const lio = 2 + i;
      const sae = 7 - i;
      events.push({ kind: "regionScored", visibility: "public", region, lio, sae });
      if (lio !== sae) {
        events.push({ kind: "scoreChanged", visibility: "public", from: track, to: track + sae - lio });
        track += sae - lio;
      }
    });
    const pub = { ...frame.view.public, score: track };
    const status: PublicState["status"] = over ? { kind: "over", winner: "sae", reason: "trackEnd" } : pub.status;
    view.set({
      ...snapshot,
      frame: { ...frame, seq: frame.seq + 1, events, view: { ...frame.view, public: { ...pub, status } } },
    });
  },
};

Object.assign(window, { scoringPage: page });
