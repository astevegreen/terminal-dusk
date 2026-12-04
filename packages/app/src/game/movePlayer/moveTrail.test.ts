// What the move player's queue remembers of a move for the country beats (#887): the events of the whole move, whose
// countries stay outlined when it ends, and the points a side is spending, across the frames that bring them.
import type { Decision, GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { advance, playing, receive, skip, start } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";

const placed = (side: Side, country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});
const spent: GameEvent = { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 };
const yesNo: Decision = { id: "d", side: "lio", kind: "yesNo", options: {} };

const first = withMap(baseFrame());
const at = (seq: number, events: GameEvent[], decision: Decision | null = null): Frame => ({
  ...first,
  seq: first.seq + seq,
  events,
  decision,
});
const LIVE: MoveOptions = { pace: "live", walks: true, instant: false };

const fed = (frames: Frame[]): MoveState => frames.reduce((s, f) => receive(s, f, LIVE), start(first));
function playedOut(state: MoveState): MoveState {
  let next = state;
  while (playing(next)) next = advance(next, LIVE);
  return next;
}
const touched = (state: MoveState): string[] =>
  state.trail.flatMap((event) => ("country" in event ? [event.country] : []));

describe("the events of the move so far", () => {
  const rivalMove = [
    at(1, [spent, placed("sae", "e1")]),
    at(2, [placed("sae", "e2")]),
    at(3, [placed("sae", "w1")], yesNo),
  ];

  it("gathers the events of every frame of the rival's move, once it has played out", () => {
    expect(touched(playedOut(fed(rivalMove)))).toEqual(["e1", "e2", "w1"]);
  });

  it("gathers them all when Skip jumps to the end", () => {
    expect(touched(skip(fed(rivalMove), LIVE))).toEqual(["e1", "e2", "w1"]);
  });

  it("starts again with the frame after one that asked the viewer something: their own action", () => {
    const acted = receive(skip(fed(rivalMove), LIVE), at(4, [placed("lio", "w2")]), LIVE);
    expect(touched(playedOut(acted))).toEqual(["w2"]);
  });

  it("starts again when the side that acts changes, where nobody is asked (a spectator's next move)", () => {
    const frames = [at(1, [placed("sae", "e1")]), at(2, [placed("sae", "e2")]), at(3, [placed("lio", "w1")])];
    expect(touched(playedOut(fed(frames.slice(0, 2))))).toEqual(["e1", "e2"]);
    expect(touched(playedOut(fed(frames)))).toEqual(["w1"]);
  });
});

describe("the points being spent", () => {
  it("are known across frames: the points come in one frame and the placements in the next", () => {
    const state = playedOut(fed([at(1, [spent, placed("sae", "e1")]), at(2, [placed("sae", "e2")])]));
    expect(state.spend).toEqual({ side: "sae", amount: 3, left: 1 });
  });

  it("are counted for the frames Skip passes over too", () => {
    expect(skip(fed([at(1, [spent, placed("sae", "e1")]), at(2, [placed("sae", "e2")])]), LIVE).spend?.left).toBe(1);
  });
});
