// What the move player knows once one more frame has shown (moveQueue.ts): the move going on, its record for "Show
// again", and what the recap has still to tell of the stretches before it. Pure, and it reads events and the public view.
import type { Frame } from "@terminal-dusk/host";
import { foldSpend } from "./countryBeat.ts";
import { actedBy, actor, firstActor, moveEvents, ownPlayAfter } from "./moveActor.ts";
import type { MoveState } from "./moveQueue.ts";

export type Following = Pick<
  MoveState,
  "shown" | "trail" | "earlier" | "telling" | "spend" | "move" | "ownPlay" | "leadsAt"
>;

/** The step of the newest lead cards, once `frame` is shown after those at `before`. */
export const leadsAfter = (before: number | null, frame: Frame): number | null =>
  frame.events.some((event) => event.kind === "openingRevealed") ? frame.seq : before;

/**
 * Whether the stretch that ends here is kept for the recap: no answer of the viewer's followed it, so nothing says they
 * have seen it. A spectator, and a replay, has no recap. With nothing kept before it, it is kept only if the rival or an
 * era's event is in it, so "Show again" does not start at the viewer's own action. What of the kept stretches is told,
 * recapStretches.ts says.
 */
function keeps({ shown, trail, earlier }: Following, frame: Frame): boolean {
  const { viewer } = frame;
  if (viewer === "spectator" || viewer !== shown.viewer) return false;
  const rivals = (side: string | undefined): boolean => side !== undefined && side !== viewer;
  return earlier.length > 0 || trail.some((e) => e.kind === "eraEventStarted" || rivals(actedBy(e)));
}

/**
 * Once `frame` shows. `trail` is the events of the frames of one side's move. A frame after one that asked the viewer
 * something (their action) starts them again, and so does a frame whose side is not the side before it (a spectator's
 * or a replay's next move, where nobody is asked). A frame that still asks the same thing is not their action: the rival
 * picked its lead card in secret. A frame that goes on to ask the viewer is the move of the side it starts with, and
 * goes on with the rival's when it only gives the viewer points to spend; in the viewer's own play those are the points
 * of the card they played, and start the viewer's part. Only the viewer's action drops what was to be told: a change of
 * side alone can come before the screen has stood still on the stretch before it.
 */
export function follow(from: Following, frame: Frame): Following {
  const { shown, trail, spend: spent, move, ownPlay: own, earlier } = from;
  const ownPlay = ownPlayAfter(own, frame);
  const leadsAt = leadsAfter(from.leadsAt, frame);
  const before = actor(trail);
  const asked = frame.decision !== null && !ownPlay;
  const now = asked ? firstActor(frame.events) : actor(frame.events);
  const acted = shown.decision !== null && shown.decision.id !== frame.decision?.id;
  const same =
    !acted && (before === undefined || now === undefined || before === now || (asked && now === frame.viewer));
  // The points a side was spending are not the next side's (a side's own placements, each after its answer, go on).
  const kept = before !== undefined && now !== undefined && before !== now ? null : spent;
  const spend = foldSpend(kept, frame.events);
  const goesOn = same || (!acted && keeps(from, frame));
  // A move whose start was not seen (the screen opened on the frame before it) is recorded from the frame before.
  const start = { before: shown, spend: kept, ownPlay: own, frames: [] };
  const record = goesOn ? (move ?? start) : start;
  // The stretches still to tell: the one before this frame joins them when this frame starts another.
  let toTell = goesOn ? earlier : [];
  if (goesOn && !same) toTell = [...earlier, { events: trail, ownPlay: own }];
  return {
    shown: frame,
    trail: same ? [...trail, ...frame.events] : moveEvents(frame, ownPlay),
    earlier: toTell,
    telling: acted ? frame.seq : from.telling,
    spend,
    ownPlay,
    leadsAt,
    move: { ...record, frames: [...record.frames, frame] },
  };
}
