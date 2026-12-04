// The test page behind countryBeats.e2e.ts (#887): the real game-against-the-AI view on a real frame of the six-region
// game (../vsAiPage.tsx), inside the app's move speed setting. `window.influencePage.aiMove()` brings SAE's spending of
// 3 points as a game against the AI brings it, one frame at a time: the points and a placement in the first country,
// a placement in the second, an intervention in the third (the last frame carries LIO's next decision).
// `playerActs()` brings the frame that LIO's first action makes.
import type { Decision, GameEvent, InfluenceEntry } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { speedSettings } from "../../src/game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "../../src/game/movePlayer/SpeedControl.tsx";
import { webStore } from "../../src/platform/storage.ts";
import { mountVsAiPage } from "../vsAiPage.tsx";

export type Spot = { country: string; name: string; region: string };

export type InfluencePage = {
  /** The countries SAE's move acts on, in order: two placements, then an intervention. */
  spots: Spot[];
  aiMove: () => void;
  playerActs: () => void;
};

const speed = speedSettings(webStore(localStorage));
const view = mountVsAiPage((game) => <MoveSpeedContext.Provider value={speed}>{game}</MoveSpeedContext.Provider>);
const map = view.start.view.public.map!;

// The first country of each of the first three regions, in the map's order.
const spots: Spot[] = [];
for (const country of map.countries) {
  if (spots.length === 3 || spots.some((p) => p.region === country.region)) continue;
  spots.push({ country: country.id, name: country.name, region: country.region });
}

const next: Decision = { id: "influence-next", side: "lio", kind: "yesNo", options: {} };

/** `influence` with `by` more of SAE's in `country`. */
function plus(influence: readonly InfluenceEntry[], country: string, by: number): InfluenceEntry[] {
  const known = influence.some((entry) => entry.country === country);
  const added = influence.map((entry) => (entry.country === country ? { ...entry, sae: entry.sae + by } : entry));
  return known ? added : [...added, { country, lio: 0, sae: by }];
}

const placed = (country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side: "sae",
  country,
  cost: 1,
});

/** Draws `events` as the next frame, with LIO's decision when `last`. */
function bring(events: GameEvent[], country: string, by: number, last: boolean): void {
  const frame: Frame = view.snapshot().frame ?? view.start;
  const pub = frame.view.public;
  view.set(
    {
      ...view.snapshot(),
      frame: {
        ...frame,
        seq: frame.seq + 1,
        events,
        decision: last ? next : null,
        view: {
          ...frame.view,
          public: { ...pub, influence: plus(pub.influence ?? [], country, by), pending: last ? [next] : [] },
        },
      },
    },
    true,
  );
}

const [first, second, third] = spots as [Spot, Spot, Spot];
const page: InfluencePage = {
  spots,
  aiMove: () => {
    const points: GameEvent = { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 };
    bring([points, placed(first.country)], first.country, 1, false);
    bring([placed(second.country)], second.country, 1, false);
    const draw: GameEvent = {
      kind: "intervened",
      visibility: "public",
      side: "sae",
      country: third.country,
      stability: 1,
      points: 1,
      draw: 4,
      result: 3,
      removed: 0,
      added: 1,
    };
    bring([draw], third.country, 1, true);
  },
  playerActs: () => {
    const frame: Frame = view.snapshot().frame ?? view.start;
    view.set(
      {
        ...view.snapshot(),
        frame: {
          ...frame,
          seq: frame.seq + 1,
          events: [],
          decision: null,
          view: { ...frame.view, public: { ...frame.view.public, pending: [] } },
        },
      },
      true,
    );
  },
};

Object.assign(window, { influencePage: page });
