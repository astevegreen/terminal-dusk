// The move player's queue with a hand shown to the viewer (#886): the beat of a `handRevealed` event holds the move until
// its panel is closed, at every speed but in no replay; Skip stops at one still to come; a hand shown to the other side
// does not hold.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { advance, beatNow, beatsOf, playing, receive, skip, start } from "./moveQueue.ts";
import type { MoveOptions } from "./moveQueue.ts";

const placed = (side: Side, country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});
const hidden: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 };
const shownToMe = (cards: string[]): GameEvent => ({
  kind: "handRevealed",
  visibility: "lio",
  side: "sae",
  cards,
  publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: cards.length },
});

const first = withMap(baseFrame());
const at = (seq: number, events: GameEvent[]): Frame => ({ ...first, seq: first.seq + seq, events });
const LIVE: MoveOptions = { pace: "live", walks: true, instant: false };
const INSTANT: MoveOptions = { ...LIVE, instant: true };
const STEP: MoveOptions = { pace: "step", walks: false, instant: false };

describe("a hand shown to the viewer holds the move", () => {
  it("is a holding beat for the viewer, and not for a hand shown to the other side", () => {
    const frame = at(1, [shownToMe(["t7", "t8"]), hidden]);
    expect(beatsOf(frame, true).map((beat) => beat.holds)).toEqual([true, false]);
  });

  it("holds nothing in a replay", () => {
    expect(beatsOf(at(1, [shownToMe(["t7"])]), false).map((beat) => beat.holds)).toEqual([false]);
  });

  it("does not make the events after it the viewer's own, nor the other side's", () => {
    const beats = beatsOf(at(1, [placed("lio", "e1"), shownToMe(["t7"]), placed("lio", "e2")]), true);
    expect(beats.map((beat) => beat.own)).toEqual([true, true, true]);
  });

  it("plays on from the hold only when it is advanced, and Skip passes it", () => {
    const frame = at(1, [shownToMe(["t7"]), placed("sae", "e1")]);
    const state = receive(start(first), frame, LIVE);
    expect(beatNow(state)?.holds).toBe(true);
    expect(beatNow(advance(state, LIVE))?.event.kind).toBe("influencePlaced");
    expect(playing(skip(state, LIVE))).toBe(false);
  });

  it("opens at Instant too, with no other beat", () => {
    const frame = at(1, [placed("sae", "e1"), shownToMe(["t7"]), placed("sae", "e2")]);
    const state = receive(start(first), frame, INSTANT);
    expect(state.queue[0]?.beats.map((beat) => beat.holds)).toEqual([true]);
    expect(playing(advance(state, INSTANT))).toBe(false);
  });

  it("is not held in a replay, which steps on its own", () => {
    const frame = at(1, [shownToMe(["t7"])]);
    expect(beatNow(receive(start(first), frame, STEP))?.holds).toBe(false);
  });

  it("is still opened when Skip comes before it: Skip stops at the next hold", () => {
    const state = receive(start(first), at(1, [placed("sae", "e1"), shownToMe(["t7"])]), LIVE);
    const skipped = skip(state, LIVE);
    expect(beatNow(skipped)?.holds).toBe(true);
    expect(playing(skip(skipped, LIVE))).toBe(false);
  });

  it("keeps a waiting hold when many beats wait behind it", () => {
    let state = receive(start(first), at(1, [shownToMe(["t7"])]), LIVE);
    for (let i = 2; i < 20; i++) state = receive(state, at(i, [placed("sae", "e1")]), LIVE);
    expect(state.queue[0]?.beats[0]?.holds).toBe(true);
  });
});
