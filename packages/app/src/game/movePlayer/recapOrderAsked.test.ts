// A screen that opens on "the card's event before or after its points?" (a reload): no program runs yet, and what
// follows is still that card's. What the rival does through it is no move of the rival's (owner, 24 Dec 2026), so it is
// told only beside a move of the rival's own, and then under the card's name.
import type { Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { recapLines } from "./moveNotes.ts";
import { receive, start } from "./moveQueue.ts";

const first = withMap(baseFrame());
const spent = (side: "lio" | "sae"): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount: 2 });
const placed: GameEvent = { kind: "influencePlaced", visibility: "public", side: "sae", country: "w2", cost: 1 };
const asked: Decision = { id: "order", side: "lio", kind: "rivalEventOrder", options: {} };
const placing: Decision = { id: "place", side: "lio", kind: "placeInfluence", options: {} };

/** LIO's frame with `s1`, a card of SAE's that LIO played, still in play. */
const frame = (seq: number, events: GameEvent[], decision: Decision, points: boolean): Frame => ({
  ...first,
  viewer: "lio",
  seq,
  events,
  decision,
  view: {
    ...first.view,
    public: {
      ...first.view.public,
      playsMade: 1,
      inPlay: ["s1"],
      inPlayBy: ["lio"],
      pending: [decision],
      stack: points
        ? [{ kind: "program", source: "s1", next: 0, vars: [], steps: [{ op: "spendPoints", side: "lio", amount: 2 }] }]
        : [],
    },
  },
});

/** The recap once the screen, opened on the order question, gets one frame with `events` and LIO's own points. */
function recap(events: GameEvent[]): string[] | null {
  const opened = start(frame(1, [], asked, false));
  const options = { pace: "live", walks: false, instant: true } as const;
  const state = receive(opened, frame(2, [...events, spent("lio")], placing, true), options);
  return recapLines(state, (id) => id.toUpperCase());
}

describe("a screen opened while the player orders a rival's card", () => {
  it("stays quiet about what the rival did through that card alone", () => {
    expect(recap([spent("sae"), placed])).toBeNull();
  });

  it("names the card beside a move of the rival's own", () => {
    const next: GameEvent = { kind: "cardPlayed", visibility: "public", side: "sae", card: "s2", as: "points" };
    expect(recap([spent("sae"), placed, next, spent("sae")])).toEqual([
      "S1's event: Cedaria +1.",
      "SAE played S2 for 2 points.",
    ]);
  });
});
