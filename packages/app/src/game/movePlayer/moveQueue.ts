// The move player's queue (#885; Decision (architect) on #885): the frames a screen has received but not yet shown,
// which beat of the oldest one plays now, and the frame the screen shows meanwhile (the last one handed on). Every beat
// comes from the waiting frame's own events, one event each, and nothing compares two states (Decision 6). Pure:
// MovePlayer.tsx keeps a MoveState, runs the beats' timers and draws the screen from it. What a beat shows on its
// country (countryBeat.ts, #887) asks the engine's `controller` about the one country an event names, before and after
// that event's own change, and never about two frames (Decision (architect) on #887).
import type { GameEvent, RegionId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { Pace } from "../../audio/useEventSounds.tsx";
import { beatOf, touchedCountries } from "../../eventPresentation.ts";
import { foldSpend } from "./countryBeat.ts";
import { actedBy, actor, firstActor, moveEvents, ownPlayAfter } from "./moveActor.ts";
import type { Spend } from "./countryBeat.ts";

/** One event's turn on the screen. */
export type Beat = {
  event: GameEvent;
  /** `[event]`, one array for the beat: the map's highlight and pulse follow it (pulse.ts). */
  events: readonly GameEvent[];
  /** The event's place in its frame's events. */
  index: number;
  /** Where the beat's sounds start: the events from here to `index` sound with it (those with no beat of their own). */
  cueFrom: number;
  /** The viewer's own event: it plays at Fast or faster, but a result that a draw decided holds (OWN_RESULT_MS). */
  own: boolean;
  /** The region of the country it acts on, which the map moves to; null when it acts on none. */
  region: RegionId | null;
  /** A hand shown to the viewer (#886): its panel stays until the viewer closes it, at every speed, and the move
   *  waits. Never in a replay, which steps through the moves itself. */
  holds: boolean;
};

/** A frame waiting to be shown, with its beats, and whether the screen holds it (the scoring walk, or an era's event,
 *  #1106: ScoringWalk.tsx). */
export type Play = { frame: Frame; beats: readonly Beat[]; scores: boolean };

export type MoveState = {
  /** The frame the screen shows: the last one handed on. */
  shown: Frame;
  /** Where the shown frame's own sounds start: 0 for all of them, past its last beat once that has sounded, Infinity
   *  when it was skipped (useEventSounds.tsx sounds the rest when the frame shows). */
  shownFrom: number;
  /** The frames waiting, oldest first. While no scoring walk is open, the first one has a beat playing. */
  queue: readonly Play[];
  /** The beat of `queue[0]` playing now. */
  at: number;
  /** A frame that scores an era has gone to the scoring walk: nothing plays until the walk has closed. */
  walk: boolean;
  /** The points the shown frame's events left being spent (the banner counts them down, #887): what the frame at
   *  the head of the queue starts from. Folded from events as frames are handed on or skipped. */
  spend: Spend | null;
  /** The events of the move so far: those of every frame shown since the viewer last had a decision of their own. Their
   *  countries stay outlined when the move ends, until the player acts (#887). */
  trail: readonly GameEvent[];
  /** The play going on is the viewer's own, or may be (a screen that opened in the middle of one): see ownPlayAfter. */
  ownPlay: boolean;
  /** The step of the newest frame handed on that showed new lead cards, or null: a recap from before them goes. */
  leadsAt: number | null;
  /** The move to show again, or null where its start was never seen (a screen that opened on its frame). */
  move: MoveRecord | null;
  /** The sounds of frames handed on in one go before the shown one, played once as they go by (MovePlayer). */
  cues: readonly GameEvent[];
};

/**
 * `pace`: a live game plays every newer frame; a replay (`step`) only the next step. `walks`: the screen walks an era's
 * scoring (ScoringWalk.tsx). `instant`: the speed is Instant, so nothing plays.
 */
export type MoveOptions = { pace: Pace; walks: boolean; instant: boolean };

/**
 * More beats than this waiting for a watcher (whose tab slept): the older frames show at once, and only the newest
 * plays. Never for a player: the fast AI sends its whole answer and the turn's end while the player's own last result
 * still plays, and the game waits for the player anyway (playtest round 3). Skip is there for one who won't watch.
 */
export const MAX_WAITING_BEATS = 12;

const NO_CUES: readonly GameEvent[] = [];

/** The move as it was shown (#892), to show again: the frame before its first frame, the points left being spent then,
 *  and the frames of the move so far. Replaying them from the frame before gives the same trail again. */
export type MoveRecord = { before: Frame; spend: Spend | null; ownPlay: boolean; frames: readonly Frame[] };
type Following = Pick<MoveState, "shown" | "trail" | "spend" | "move" | "ownPlay" | "leadsAt">;

/** The step of the newest lead cards, once `frame` is shown after those at `before`. */
const leadsAfter = (before: number | null, frame: Frame): number | null =>
  frame.events.some((event) => event.kind === "openingRevealed") ? frame.seq : before;

/**
 * The move's events once `frame` is shown after `shown`: those of the frames of one side's move. A frame after one that
 * asked the viewer something (their action) starts them again, and so does a frame whose side is not the side before
 * it (a spectator's or a replay's next move, where nobody is asked). A frame that still asks the same thing is not
 * their action: the rival picked its lead card in secret. A frame that goes on to ask the viewer is the move of the
 * side it starts with, and goes on with the rival's when it only gives the viewer points to spend; in the viewer's
 * own play those are the points of the card they played, and start the viewer's part.
 */
function follow(from: Following, frame: Frame): Omit<Following, "shown"> {
  const { shown, trail, spend: spent, move, ownPlay: own } = from;
  const ownPlay = ownPlayAfter(own, frame);
  const leadsAt = leadsAfter(from.leadsAt, frame);
  const before = actor(trail);
  const asked = frame.decision !== null && !ownPlay;
  const now = asked ? firstActor(frame.events) : actor(frame.events);
  const acted = shown.decision !== null && shown.decision.id !== frame.decision?.id;
  const same =
    !acted && (before === undefined || now === undefined || before === now || (asked && now === frame.viewer));
  // The points a side was spending are not the next side's (a side's own placements, each after its answer, go on).
  const spend = before !== undefined && now !== undefined && before !== now ? null : spent;
  if (!same)
    return {
      trail: moveEvents(frame, ownPlay),
      spend,
      ownPlay,
      leadsAt,
      move: { before: shown, spend, ownPlay: own, frames: [frame] },
    };
  // A move whose start was not seen (the screen opened on the frame before it) is recorded from the frame before.
  const record = move ?? { before: shown, spend, ownPlay: own, frames: [] };
  const frames = [...record.frames, frame];
  return { trail: [...trail, ...frame.events], spend, ownPlay, leadsAt, move: { ...record, frames } };
}

/** A screen's first frame: it shows at once and never plays. In the middle of an era's event (#1106), the frames after
 *  it wait for its panel, as for a walk; the move player closes a walk that never opens. */
export const start = (frame: Frame): MoveState => ({
  shown: frame,
  shownFrom: 0,
  queue: [],
  at: 0,
  walk: frame.view.public.eraEvent !== undefined,
  spend: null,
  trail: frame.events,
  ownPlay: ownPlayAfter(true, frame),
  leadsAt: leadsAfter(null, frame),
  move: null,
  cues: NO_CUES,
});

/** True while a beat plays: frames wait, and no scoring walk is open. */
export const playing = (state: MoveState): boolean => state.queue.length > 0 && !state.walk;

/** The beat playing now, if any. */
export const beatNow = (state: MoveState): Beat | undefined =>
  playing(state) ? state.queue[0]?.beats[state.at] : undefined;

/** The frame the screen draws while frames wait: `frame`, with no decision and nobody pending, so no answer or cue to
 *  move shows (the side-to-move marks, the home box's pulse, "SAE is playing…"). */
export const held = (frame: Frame): Frame => ({
  ...frame,
  decision: null,
  view: { ...frame.view, public: { ...frame.view.public, pending: [] } },
});

/** The events the screen holds on: from here the scoring walk, or an era's event (#1106), shows the rest. */
const holdsOn = (event: GameEvent): boolean => event.kind === "regionScored" || event.kind === "eraEventStarted";
const scoresAt = (frame: Frame): number => frame.events.findIndex(holdsOn);

/**
 * The beats of `frame`: one for each event whose presentation has one, in order, up to its first `regionScored` or
 * `eraEventStarted` (the scoring walk and the event's panel show the rest). An event with a side is the viewer's own when that side is the viewer's, and only when
 * `ownFast` (a live game, not a replay); an event with no side goes with the last event before it that had one.
 */
export function beatsOf(frame: Frame, ownFast: boolean): Beat[] {
  const countries = frame.view.public.map?.countries ?? [];
  const beats: Beat[] = [];
  let own = false;
  let cueFrom = 0;
  for (const [index, event] of frame.events.entries()) {
    if (holdsOn(event)) break;
    // `side` is not always who acted (a shown hand's is whose hand it was, a draw's who drew): actedBy tells.
    const by = actedBy(event);
    if (by !== undefined) own = ownFast && by === frame.viewer;
    if (beatOf(event) === 0) continue;
    const country = touchedCountries([event])[0];
    const region = countries.find((c) => c.id === country)?.region ?? null;
    const holds = ownFast && event.kind === "handRevealed" && event.visibility === frame.viewer;
    beats.push({ event, events: [event], index, cueFrom, own, region, holds });
    cueFrom = index + 1;
  }
  return beats;
}

/** Hands on the first waiting frame (its beats have played), then each one after it with nothing to play, stopping at
 *  one that goes to the scoring walk. The sounds of those it passes are kept in `cues`. */
function handOn(state: MoveState, options: MoveOptions): MoveState {
  let { queue, shown, shownFrom, spend, trail, move, ownPlay, leadsAt } = state;
  const cues: GameEvent[] = [];
  let walk = false;
  for (let first = true; queue.length > 0 && !walk && (first || queue[0]!.beats.length === 0); first = false) {
    const play = queue[0]!;
    if (!first) cues.push(...shown.events.slice(shownFrom));
    ({ trail, move, spend, ownPlay, leadsAt } = follow({ shown, trail, spend, move, ownPlay, leadsAt }, play.frame));
    shown = play.frame;
    spend = foldSpend(spend, play.frame.events);
    shownFrom = (play.beats.at(-1)?.index ?? -1) + 1;
    queue = queue.slice(1);
    walk = options.walks && play.scores;
  }
  return {
    ...state,
    shown,
    shownFrom,
    queue,
    spend,
    trail,
    move,
    ownPlay,
    leadsAt,
    at: 0,
    walk,
    cues: cues.length === 0 ? NO_CUES : cues,
  };
}

/** The next beat, or, after the last, the frame handed on. Nothing while a scoring walk is open. */
export function advance(state: MoveState, options: MoveOptions): MoveState {
  const play = state.queue[0];
  if (play === undefined || state.walk) return state;
  return state.at + 1 < play.beats.length ? { ...state, at: state.at + 1 } : handOn(state, options);
}

/**
 * Skip (or a tap, or Escape): every waiting frame shows at once and the beats left stay silent. It stops at a frame
 * that scores an era, so its walk still shows, with the walk's own sounds, and at a hand shown to the viewer that is
 * still to come (#886), whose panel must be seen; a hold being skipped itself is passed.
 */
export function skip(state: MoveState, options: MoveOptions): MoveState {
  if (!playing(state)) return state;
  let { queue, shown, shownFrom, spend, trail, move, ownPlay, leadsAt } = state;
  let from = state.at + 1;
  let walk = false;
  while (queue.length > 0 && !walk) {
    const play = queue[0]!;
    const hold = play.beats.findIndex((beat, i) => i >= from && beat.holds);
    if (hold >= 0) {
      const handed = { shown, shownFrom, queue, spend, trail, move, ownPlay, leadsAt };
      return { ...state, ...handed, at: hold, walk: false, cues: NO_CUES };
    }
    ({ trail, move, spend, ownPlay, leadsAt } = follow({ shown, trail, spend, move, ownPlay, leadsAt }, play.frame));
    shown = play.frame;
    spend = foldSpend(spend, play.frame.events);
    walk = options.walks && play.scores;
    shownFrom = walk ? scoresAt(play.frame) : Infinity;
    queue = queue.slice(1);
    from = 0;
  }
  return { ...state, shown, shownFrom, queue, spend, trail, move, ownPlay, leadsAt, at: 0, walk, cues: NO_CUES };
}

/** The scoring walk has closed: the frames that waited for it play on. */
export function walkClosed(state: MoveState, options: MoveOptions): MoveState {
  if (!state.walk) return state;
  const open = { ...state, walk: false };
  return open.queue[0]?.beats.length === 0 ? handOn(open, options) : open;
}

const waitingBeats = (state: MoveState): number =>
  state.queue.reduce((sum, play) => sum + play.beats.length, 0) - state.at;

/** With more than MAX_WAITING_BEATS waiting for a spectator, the oldest frames show at once, silent, until few enough
 *  are left. */
function trimmed(state: MoveState, options: MoveOptions): MoveState {
  let next = state;
  while (
    next.shown.viewer === "spectator" &&
    !next.walk &&
    next.queue.length > 1 &&
    !next.queue[0]!.scores &&
    !next.queue[0]!.beats.some((beat) => beat.holds) &&
    waitingBeats(next) > MAX_WAITING_BEATS
  ) {
    const [dropped, ...rest] = next.queue;
    const followed = follow(next, dropped!.frame);
    next = {
      ...next,
      shown: dropped!.frame,
      shownFrom: Infinity,
      queue: rest,
      ...followed,
      spend: foldSpend(followed.spend, dropped!.frame.events),
      at: 0,
    };
    if (rest[0]!.beats.length === 0) next = handOn(next, options);
  }
  return next;
}

/** A newer copy of the newest step (the same seq) in place of the one held. */
function replaced(state: MoveState, frame: Frame): MoveState {
  const last = state.queue.at(-1);
  if (last === undefined) return { ...state, shown: frame };
  return { ...state, queue: [...state.queue.slice(0, -1), { ...last, frame }] };
}

/**
 * The state after the screen receives `frame`. Only a newer step of the same game plays (in a replay, only the next
 * step); another game, an older step or a replay's jump starts again from it, shown at once and silent. A frame with
 * nothing to play shows at once unless others wait before it or a scoring walk is open.
 */
export function receive(state: MoveState, frame: Frame, options: MoveOptions): MoveState {
  const latest = state.queue.at(-1)?.frame ?? state.shown;
  if (frame === latest) return state;
  if (frame.matchId !== latest.matchId) return start(frame);
  if (frame.seq === latest.seq) return replaced(state, frame);
  const forward = options.pace === "step" ? frame.seq === latest.seq + 1 : frame.seq > latest.seq;
  if (!forward) return start(frame);
  // A replay plays one step at a time: the next one ends the one playing.
  const before = options.pace === "step" ? skip(state, options) : state;
  // At Instant nothing plays, but a hand shown to the viewer still opens its panel (#886).
  const all = beatsOf(frame, options.pace === "live");
  const beats = options.instant ? all.filter((beat) => beat.holds) : all;
  const play: Play = { frame, beats, scores: scoresAt(frame) >= 0 };
  const next = { ...before, queue: [...before.queue, play] };
  if (before.queue.length === 0 && !before.walk && beats.length === 0) return handOn(next, options);
  return trimmed(next, options);
}

/**
 * "Show the move again" (#892): the screen goes back to the frame before the move and its frames play once more, at
 * the speed now set, through this same queue. Nothing changes while a move plays, at Instant (nothing would show), when
 * the move's start was never seen, or when the move scores an era (its walk has been seen).
 */
export function replayMove(state: MoveState, options: MoveOptions): MoveState {
  const { move } = state;
  if (move === null || options.instant || state.queue.length > 0 || state.walk) return state;
  const plays = move.frames.map((frame): Play => ({
    frame,
    beats: beatsOf(frame, options.pace === "live"),
    scores: scoresAt(frame) >= 0,
  }));
  if (plays.some((play) => play.scores) || plays.every((play) => play.beats.length === 0)) return state;
  const back: MoveState = {
    ...state,
    shown: move.before,
    shownFrom: 0,
    queue: plays,
    at: 0,
    spend: move.spend,
    ownPlay: move.ownPlay,
    // The record is made again as the frames are handed on, so they are never added to it twice.
    move: null,
    trail: move.before.events,
    cues: NO_CUES,
  };
  return plays[0]!.beats.length === 0 ? handOn(back, options) : back;
}
