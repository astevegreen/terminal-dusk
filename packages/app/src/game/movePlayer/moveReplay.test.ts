// "Show the move again" (#892): the queue goes back to the frame before the move and plays its frames once more.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { advance, beatNow, playing, receive, replayMove, start } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";

const placed = (country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side: "sae",
  country,
  cost: 1,
});
const first = withMap(baseFrame());
/** A frame of the rival's move: nothing is asked of the viewer until the move ends. */
const at = (seq: number, events: GameEvent[]): Frame => ({ ...first, seq: first.seq + seq, events, decision: null });
const LIVE: MoveOptions = { pace: "live", walks: true, instant: false };

/** The screen shown frame 1 and then a move of two frames, all played out. */
function afterMove(): { state: MoveState; frames: Frame[] } {
  const frames = [at(1, [placed("e1")]), at(2, [placed("w2")])];
  let state = frames.reduce((s, f) => receive(s, f, LIVE), start(first));
  while (playing(state)) state = advance(state, LIVE);
  return { state, frames };
}

describe("showing the move again", () => {
  it("goes back to the frame before the move and queues its frames", () => {
    const { state, frames } = afterMove();
    const again = replayMove(state, LIVE);
    expect(again.shown).toBe(first);
    expect(again.queue.map((play) => play.frame)).toEqual(frames);
    expect(beatNow(again)?.event).toEqual(placed("e1"));
  });

  it("plays to the same end, with the same move still there to show again", () => {
    const { state, frames } = afterMove();
    let again = replayMove(state, LIVE);
    while (playing(again)) again = advance(again, LIVE);
    expect(again.shown).toBe(frames[1]);
    expect(again.trail).toEqual(state.trail);
    expect(again.move?.frames).toEqual(frames);
  });

  it("shows the move again each time, never adding its frames twice, when the screen opened part way through it", () => {
    const opened = { ...first, decision: null };
    const frames = [at(1, [placed("e1")]), at(2, [placed("w2")])];
    let state = frames.reduce((s, f) => receive(s, f, LIVE), start(opened));
    while (playing(state)) state = advance(state, LIVE);
    for (let tap = 0; tap < 2; tap++) {
      state = replayMove(state, LIVE);
      expect(state.queue).toHaveLength(2);
      while (playing(state)) state = advance(state, LIVE);
      expect(state.move?.frames).toEqual(frames);
    }
  });

  it("keeps SAE's move as one move when a frame of it ends with LIO's refill draw or LIO's hand shown", () => {
    const refill: GameEvent = { kind: "cardDrawnHidden", visibility: "public", side: "lio" };
    const shown: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 2 };
    const frames = [at(1, [placed("e1"), shown]), at(2, [placed("w2"), refill])];
    let state = frames.reduce((s, f) => receive(s, f, LIVE), start(first));
    while (playing(state)) state = advance(state, LIVE);
    expect(state.move?.frames).toEqual(frames);
  });

  it("does nothing at Instant, while a move plays, or where the move's start was never seen", () => {
    const { state } = afterMove();
    expect(replayMove(state, { ...LIVE, instant: true })).toBe(state);
    const playingNow = receive(state, at(3, [placed("e1")]), LIVE);
    expect(replayMove(playingNow, LIVE)).toBe(playingNow);
    const fresh = start(first);
    expect(replayMove(fresh, LIVE)).toBe(fresh);
  });
});
