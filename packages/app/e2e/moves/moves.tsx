// The test page behind movePlayer.e2e.ts (#885): the real game-against-the-AI view on a real frame of the six-region
// game (../vsAiPage.tsx), inside the app's move speed setting, kept in the page's localStorage as appRoot.tsx keeps it.
// `window.movesPage.aiMove()` brings SAE's move as a game against the AI brings it: one frame for each placement, each
// drawn on its own, in three countries of three regions; the last frame carries LIO's next decision.
import type { Decision, GameEvent, InfluenceEntry } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { speedSettings } from "../../src/game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "../../src/game/movePlayer/SpeedControl.tsx";
import { webStore } from "../../src/platform/storage.ts";
import { mountVsAiPage } from "../vsAiPage.tsx";

/** A country the move places in. */
export type Placement = { country: string; name: string; region: string };

export type MovesPage = {
  /** The countries SAE's move places in, in order. */
  placements: Placement[];
  /** SAE's influence in each of them once the move has played. */
  after: Record<string, number>;
  /** Brings SAE's move. */
  aiMove: () => void;
};

const speed = speedSettings(webStore(localStorage));
const view = mountVsAiPage((game) => <MoveSpeedContext.Provider value={speed}>{game}</MoveSpeedContext.Provider>);
const map = view.start.view.public.map!;

// The first country of each of the first three regions, in the map's order.
const placements: Placement[] = [];
for (const country of map.countries) {
  if (placements.length === 3 || placements.some((p) => p.region === country.region)) continue;
  placements.push({ country: country.id, name: country.name, region: country.region });
}

const next: Decision = { id: "moves-next", side: "lio", kind: "yesNo", options: {} };

/** `influence` with one more of SAE's in `country`. */
function plusOne(influence: readonly InfluenceEntry[], country: string): InfluenceEntry[] {
  const known = influence.some((entry) => entry.country === country);
  const added = influence.map((entry) => (entry.country === country ? { ...entry, sae: entry.sae + 1 } : entry));
  return known ? added : [...added, { country, lio: 0, sae: 1 }];
}

const startInfluence = view.start.view.public.influence ?? [];
const after: Record<string, number> = {};
for (const { country } of placements) {
  after[country] = (startInfluence.find((entry) => entry.country === country)?.sae ?? 0) + 1;
}

const page: MovesPage = {
  placements,
  after,
  aiMove: () => {
    let frame: Frame = view.snapshot().frame ?? view.start;
    placements.forEach(({ country }, i) => {
      const last = i === placements.length - 1;
      const event: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country, cost: 1 };
      const pub = frame.view.public;
      frame = {
        ...frame,
        seq: frame.seq + 1,
        events: [event],
        decision: last ? next : null,
        view: {
          ...frame.view,
          public: { ...pub, influence: plusOne(pub.influence ?? [], country), pending: last ? [next] : [] },
        },
      };
      // Each frame drawn before the next arrives, as the AI's answers come one at a time from its worker.
      view.set({ ...view.snapshot(), frame }, true);
    });
  },
};

Object.assign(window, { movesPage: page });
