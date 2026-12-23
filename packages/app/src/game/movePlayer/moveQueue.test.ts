import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { MAX_WAITING_BEATS, advance, beatsOf, held, playing, receive, skip, start, walkClosed } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";

const placed = (side: Side, country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});
const spent = (side: Side): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount: 2 });
const drew = (side: Side): GameEvent => ({ kind: "cardDrawnHidden", visibility: "public", side });
const rises: GameEvent = { kind: "escalationChanged", visibility: "public", from: 1, to: 2 };
const scoredWest: GameEvent = { kind: "regionScored", visibility: "public", region: "west", lio: 3, sae: 1 };
const scoreMoved: GameEvent = { kind: "scoreChanged", visibility: "public", from: 0, to: -2 };

const first = withMap(baseFrame());
/** The frame `seq` steps after the first, as the viewer (LIO) sees it, with these events. */
const at = (seq: number, events: GameEvent[], matchId = first.matchId): Frame => ({
  ...first,
  matchId,
  seq: first.seq + seq,
  events,
});

const LIVE: MoveOptions = { pace: "live", walks: true, instant: false };
const STEP: MoveOptions = { pace: "step", walks: false, instant: false };

/** Hands each frame to the queue in turn, as a screen receiving them would. */
const fed = (frames: Frame[], options = LIVE, from: MoveState = start(first)): MoveState =>
  frames.reduce((state, frame) => receive(state, frame, options), from);

/** Plays every beat to the end, as the timers would, without stopping for a scoring walk. */
function playedOut(state: MoveState, options = LIVE): MoveState {
  let next = state;
  while (playing(next)) next = advance(next, options);
  return next;
}

describe("the beats of a frame", () => {
  it("gives each event its own beat, in the frame's order, and none to the card draws", () => {
    const frame = at(1, [drew("sae"), spent("sae"), placed("sae", "e1"), placed("sae", "w2")]);
    expect(beatsOf(frame, true).map((beat) => beat.event)).toEqual([
      spent("sae"),
      placed("sae", "e1"),
      placed("sae", "w2"),
    ]);
  });

  it("names the region of the country each event acts on, for the map to move to", () => {
    const beats = beatsOf(at(1, [placed("sae", "e1"), placed("sae", "w2"), rises]), true);
    expect(beats.map((beat) => beat.region)).toEqual(["east", "west", null]);
  });

  it("plays only the events before an era's scoring: the scoring walk shows the rest", () => {
    const beats = beatsOf(at(1, [placed("sae", "e1"), scoredWest, scoreMoved, rises]), true);
    expect(beats.map((beat) => beat.event)).toEqual([placed("sae", "e1")]);
  });

  it("marks the viewer's own events, and an event with no side takes the side of the one before it", () => {
    const beats = beatsOf(at(1, [placed("lio", "w1"), rises, placed("sae", "e1"), rises]), true);
    expect(beats.map((beat) => beat.own)).toEqual([true, true, false, false]);
  });

  it("marks nothing as the viewer's own for a spectator, or in a replay", () => {
    const spectator = { ...at(1, [placed("lio", "w1")]), viewer: "spectator" as const };
    expect(beatsOf(spectator, true)[0]!.own).toBe(false);
    expect(beatsOf(at(1, [placed("lio", "w1")]), false)[0]!.own).toBe(false);
  });

  it("sounds each beat with the beatless events since the one before it", () => {
    const beats = beatsOf(
      at(1, [drew("sae"), placed("sae", "e1"), drew("sae"), drew("sae"), placed("sae", "w2")]),
      true,
    );
    expect(beats.map((beat) => [beat.cueFrom, beat.index])).toEqual([
      [0, 1],
      [2, 4],
    ]);
  });
});

describe("the queue of frames", () => {
  it("never plays the first frame a screen sees", () => {
    const state = start(at(5, [placed("sae", "e1")]));
    expect(playing(state)).toBe(false);
    expect(state.shown.seq).toBe(first.seq + 5);
  });

  it("holds a new frame with events to play, and shows the frame before it meanwhile", () => {
    const next = at(1, [placed("sae", "e1"), placed("sae", "w2")]);
    const state = fed([next]);
    expect(playing(state)).toBe(true);
    expect(state.shown).toBe(first);
    expect(state.queue[0]!.beats[state.at]!.event).toEqual(placed("sae", "e1"));
  });

  it("plays the beats in order and then shows the frame, with its sounds starting after the last beat's", () => {
    const next = at(1, [placed("sae", "e1"), placed("sae", "w2"), drew("sae")]);
    let state = fed([next]);
    state = advance(state, LIVE);
    expect(state.queue[0]!.beats[state.at]!.event).toEqual(placed("sae", "w2"));
    state = advance(state, LIVE);
    expect(playing(state)).toBe(false);
    expect(state.shown).toBe(next);
    expect(state.shownFrom).toBe(2);
  });

  it("shows a frame with nothing to play at once, when nothing else is waiting", () => {
    const draws = at(1, [drew("sae"), drew("sae")]);
    const state = fed([draws]);
    expect(playing(state)).toBe(false);
    expect(state.shown).toBe(draws);
    expect(state.shownFrom).toBe(0);
  });

  it("shows everything at once at Instant, as before the move player", () => {
    const next = at(1, [placed("sae", "e1"), placed("sae", "w2")]);
    const state = fed([next], { ...LIVE, instant: true });
    expect(playing(state)).toBe(false);
    expect(state.shown).toBe(next);
  });

  it("plays every waiting frame in order, one after another, each shown once its beats have played", () => {
    const one = at(1, [placed("sae", "e1")]);
    const two = at(2, [placed("sae", "w2")]);
    let state = fed([one, two]);
    expect(state.shown).toBe(first);
    state = advance(state, LIVE);
    expect(state.shown).toBe(one);
    expect(state.queue[0]!.beats[state.at]!.event).toEqual(placed("sae", "w2"));
    state = advance(state, LIVE);
    expect(state.shown).toBe(two);
    expect(playing(state)).toBe(false);
  });

  it("shows a waiting frame with nothing to play right after the one before it, keeping the sounds in between", () => {
    const one = at(1, [placed("sae", "e1"), drew("sae")]);
    const draws = at(2, [drew("lio"), drew("lio")]);
    const state = playedOut(fed([one, draws]));
    expect(state.shown).toBe(draws);
    expect(state.cues).toEqual([drew("sae")]);
  });

  it("takes a newer copy of the same step in place of the one it had", () => {
    const one = at(1, [placed("sae", "e1")]);
    const again = { ...one };
    const state = fed([one, again]);
    expect(state.queue).toHaveLength(1);
    expect(state.queue[0]!.frame).toBe(again);
    expect(playedOut(state).shown).toBe(again);
  });

  it("starts again from a frame of another game, or an older step, and plays nothing", () => {
    const one = at(1, [placed("sae", "e1")]);
    expect(fed([one, at(0, [placed("sae", "e1")], "other")]).queue).toHaveLength(0);
    expect(fed([at(3, []), at(2, [placed("sae", "e1")])]).shown.seq).toBe(first.seq + 2);
    expect(playing(fed([at(3, []), at(2, [placed("sae", "e1")])]))).toBe(false);
  });

  it("shows a spectator the older frames at once when more than 12 beats wait, and plays only the newest", () => {
    const many = (seq: number): Frame => ({
      ...at(
        seq,
        Array.from({ length: 5 }, () => placed("sae", "e1")),
      ),
      viewer: "spectator",
    });
    const state = fed([many(1), many(2), many(3)], LIVE, start({ ...first, viewer: "spectator" }));
    const waiting = state.queue.reduce((sum, play) => sum + play.beats.length, 0) - state.at;
    expect(waiting).toBeLessThanOrEqual(MAX_WAITING_BEATS);
    expect(state.queue.at(-1)!.frame.seq).toBe(first.seq + 3);
    expect(state.shown.seq).toBeGreaterThan(first.seq);
    expect(state.shownFrom).toBe(Infinity);
  });
});

describe("Skip", () => {
  it("jumps to the end: the newest frame shows at once, and the beats skipped stay silent", () => {
    const one = at(1, [placed("sae", "e1"), placed("sae", "w2")]);
    const two = at(2, [placed("sae", "w3")]);
    const state = skip(fed([one, two]), LIVE);
    expect(playing(state)).toBe(false);
    expect(state.shown).toBe(two);
    expect(state.queue).toHaveLength(0);
    expect(state.shownFrom).toBe(Infinity);
  });

  it("stops at a frame that scores an era, so its scoring walk still shows, with the walk's sounds", () => {
    const one = at(1, [placed("sae", "e1"), scoredWest, scoreMoved]);
    const two = at(2, [placed("sae", "w3")]);
    const state = skip(fed([one, two]), LIVE);
    expect(state.shown).toBe(one);
    expect(state.walk).toBe(true);
    expect(state.shownFrom).toBe(1);
    expect(state.queue.map((play) => play.frame)).toEqual([two]);
  });
});

describe("an era's scoring", () => {
  it("plays the events before the scoring, then hands the frame to the walk and waits until it closes", () => {
    const scoring = at(1, [placed("sae", "e1"), scoredWest, scoreMoved]);
    const after = at(2, [placed("sae", "w3")]);
    let state = advance(fed([scoring, after]), LIVE);
    expect(state.shown).toBe(scoring);
    expect(state.walk).toBe(true);
    expect(playing(state)).toBe(false);
    expect(advance(state, LIVE)).toBe(state);
    state = walkClosed(state, LIVE);
    expect(playing(state)).toBe(true);
    expect(state.queue[0]!.frame).toBe(after);
  });

  it("holds frames that arrive while the walk is open, even ones with nothing to play", () => {
    const scoring = at(1, [scoredWest, scoreMoved]);
    const draws = at(2, [drew("lio")]);
    let state = fed([scoring, draws]);
    expect(state.shown).toBe(scoring);
    expect(state.walk).toBe(true);
    expect(state.queue.map((play) => play.frame)).toEqual([draws]);
    state = walkClosed(state, LIVE);
    expect(state.shown).toBe(draws);
    expect(state.queue).toHaveLength(0);
  });

  it("does not wait for a walk where none is drawn (a replay)", () => {
    const scoring = at(1, [scoredWest, scoreMoved]);
    expect(fed([scoring], STEP).walk).toBe(false);
  });
});

describe("the replay's steps", () => {
  it("plays a step forward, and shows a jump or a step back at once", () => {
    expect(playing(fed([at(1, [placed("sae", "e1")])], STEP))).toBe(true);
    expect(playing(fed([at(4, [placed("sae", "e1")])], STEP))).toBe(false);
    expect(playing(fed([at(4, []), at(3, [placed("sae", "e1")])], STEP))).toBe(false);
  });

  it("ends the step playing when the next one arrives, and plays the next", () => {
    const one = at(1, [placed("sae", "e1"), placed("sae", "w2")]);
    const two = at(2, [placed("lio", "w3")]);
    const state = fed([one, two], STEP);
    expect(state.shown).toBe(one);
    expect(state.shownFrom).toBe(Infinity);
    expect(state.queue.map((play) => play.frame)).toEqual([two]);
    expect(state.queue[0]!.beats[0]!.own).toBe(false);
  });
});

describe("the points being spent", () => {
  it("go on while one side moves, and are not the next side's when the side changes", () => {
    const mine = at(1, [spent("sae"), placed("sae", "e1")]);
    const theirs = at(2, [placed("lio", "w3")]);
    expect(playedOut(fed([mine], STEP)).spend).toEqual({ side: "sae", amount: 2, left: 1 });
    const after = playedOut(fed([mine, theirs], LIVE));
    expect(after.shown).toBe(theirs);
    expect(after.spend).toBeNull();
    expect(after.move?.spend).toBeNull();
  });
});

describe("the held frame", () => {
  it("is the shown frame with no decision and nobody pending, so no answer or side-to-move cue shows", () => {
    const decision = { id: "d", side: "lio" as const, kind: "yesNo" as const, options: {} };
    const frame = {
      ...first,
      decision,
      view: { ...first.view, public: { ...first.view.public, pending: [decision] } },
    };
    const shown = held(frame);
    expect(shown.decision).toBeNull();
    expect(shown.view.public.pending).toEqual([]);
    expect(shown.events).toBe(frame.events);
    expect(shown.seq).toBe(frame.seq);
  });
});
