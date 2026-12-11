// The frames a session received lately (docs/follow-ups.md, 1 Dec, reviewer on #818; Decision (architect), 9 Dec):
// two frames can reach React in one batched render, and the screen is then drawn once, with the newer. Each session
// keeps its last frames by seq (`recent`), the page hands them to the game screen beside `frame`, and the move player
// takes, in order, each one newer than the last it has, before `frame`: the skipped frame's moves still play, and an
// era's scoring frame still goes to the scoring walk. A store can't tell whether a frame was drawn, so it never merges
// one frame's events into the next.
import type { Frame } from "@terminal-dusk/host";
import { receive } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";

/** How many frames a session keeps: far more than one render ever skips. */
export const RECENT_FRAMES = 16;

const sameGame = (a: Frame, b: Frame): boolean => a.matchId === b.matchId && a.viewer === b.viewer;

/**
 * `recent` with `frame` added, oldest first and at most RECENT_FRAMES. A frame for another match or viewer, or an
 * older one (the game started again), starts the list again; a frame with the last one's seq takes its place.
 */
export function withRecent(recent: readonly Frame[], frame: Frame): readonly Frame[] {
  const last = recent.at(-1);
  if (last === undefined || !sameGame(last, frame) || frame.seq < last.seq) return [frame];
  const kept = frame.seq === last.seq ? recent.slice(0, -1) : recent;
  return [...kept, frame].slice(-RECENT_FRAMES);
}

/** The move player's state once it has taken each frame of `recent` after its latest and before `frame`, then `frame`. */
export function receiveRecent(
  state: MoveState,
  recent: readonly Frame[],
  frame: Frame,
  options: MoveOptions,
): MoveState {
  const latest = state.queue.at(-1)?.frame ?? state.shown;
  if (frame === latest) return state;
  // A replay plays one step at a time (pace "step"), and is handed no `recent`.
  const skipped = sameGame(latest, frame)
    ? recent.filter((f) => sameGame(f, frame) && f.seq > latest.seq && f.seq < frame.seq)
    : [];
  return [...skipped, frame].reduce((s, f) => receive(s, f, options), state);
}
