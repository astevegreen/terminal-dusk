// What the tests of an era's event on screen share (#1106): a made-up event and the frames that bring it. The event
// is in no ruleset and no list the app ships, so no real game can meet it.
import type { Decision, GameEvent, Side, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { EraEventCard } from "../../eraEvents.ts";
import { cardName } from "../../testMode/fixture.ts";
import { influence } from "./mapFixture.ts";
import { ERA, first } from "./scoringWalkKit.tsx";

export const TEST_EVENT: EraEventCard = {
  id: "x1",
  era: "era-2",
  name: "The Test Summit",
  text: "Era 2 starts. Each side gets 3 points to place in Alderland and Cedaria.",
  history: "Nothing of this happened: it is made up for the tests.",
};

export const label = (id: string): string => (id === TEST_EVENT.id ? TEST_EVENT.name : cardName(id));

export const placing = (side: Side, points = 3): Decision => ({
  id: `event-${side}-${points}`,
  side,
  kind: "placeInfluence",
  options: { points, countries: ["w1", "w2"] },
});

const changed = (side: Side): GameEvent => ({
  kind: "influenceChanged",
  visibility: "public",
  side,
  country: "w1",
  change: 1,
  source: TEST_EVENT.id,
});

/** What the engine says as the event starts: its fixed changes, then SAE's points to place. */
export const EVENT_EVENTS: readonly GameEvent[] = [
  { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
  { kind: "eraEventStarted", visibility: "public", era: "era-2", event: TEST_EVENT.id },
  { kind: "escalationChanged", visibility: "public", from: 1, to: 0 },
  changed("lio"),
  changed("sae"),
  { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 },
];

/** The public part while the event is running and `side` places. */
function running(frame: Frame, side: Side, points: number): Frame["view"]["public"] {
  return {
    ...frame.view.public,
    era: "era-2",
    eraEvent: TEST_EVENT.id,
    turn: 4,
    playsMade: 0,
    escalation: 0,
    influence: influence.map((entry) =>
      entry.country === "w1" ? { ...entry, lio: entry.lio + 1, sae: entry.sae + 1 } : entry,
    ),
    pending: [placing(side, points)],
    stack: [{ kind: "program", source: TEST_EVENT.id, steps: [], next: 0, vars: [] }],
  };
}

/** `frame` as `viewer` sees it while `side` places the event's points. */
export function during(frame: Frame, viewer: Viewer, side: Side = "sae", points = 3): Frame {
  return {
    ...frame,
    viewer,
    decision: viewer === side ? placing(side, points) : null,
    view: { ...frame.view, public: running(frame, side, points) },
  };
}

/** The frame that scores Era 1 (unless `scoring` is false), starts Era 2 and its event. */
export function eventFrame(viewer: Viewer, scoring = true): Frame {
  const before = first();
  const events = [...(scoring ? ERA : []), ...EVENT_EVENTS];
  return during({ ...before, seq: before.seq + 1, events }, viewer);
}

/** The screen before it: Era 1's last turn, for the same viewer. */
export const lastTurn = (viewer: Viewer): Frame => ({ ...first(), viewer });
