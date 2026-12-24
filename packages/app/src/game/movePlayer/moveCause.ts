// Which card each part of a move came from, where its events don't say (#892): the recap (moveSummary.ts) reads events
// alone, and none names a card while a lead card resolves, while a reaction runs after the viewer's answer, or while the
// rival's side of a card the viewer played acts. The frames do: each says which cards are in play, who picked them and
// whose program runs. It reads the public view and works out no rule.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { MoveRecord } from "./moveQueue.ts";
import type { MoveCause } from "./moveSummary.ts";

/** What the program running in `frame` is, for its viewer; null for none, or for a card its own event names. */
function causeIn({ view, viewer }: Frame): MoveCause | null {
  const { stack, inPlay, inPlayBy, playsMade } = view.public;
  const running = stack.findLast((block) => block.kind === "program");
  const card = running?.kind === "program" ? running.source : undefined;
  if (card === undefined) return null;
  const at = inPlay.indexOf(card);
  if (at < 0) return { kind: "reaction", card };
  if (inPlayBy[at] === viewer) return { kind: "ownCard", card };
  return playsMade === 0 ? { kind: "lead", card } : null;
}

/** Whether both are the same card acting in the same way, or both nothing. */
export const same = (a: MoveCause | null, b: MoveCause | null): boolean => a?.kind === b?.kind && a?.card === b?.card;

/** Where in `events` the part of `now` starts, `was` being what ran before them. */
function startOf(events: readonly GameEvent[], was: MoveCause | null, now: MoveCause | null): number {
  if (now === null) return events.length;
  const fired = events.findIndex((event) => event.kind === "triggerFired" && event.source === now.card);
  if (fired >= 0) return fired;
  if (was === null) return 0;
  // Points a side is given are spent on the card then running; what comes before them can be the end of the last one.
  const spent = events.findLastIndex((event) => event.kind === "pointsSpent");
  return spent < 0 ? events.length : spent;
}

/**
 * The card that each event of `move` came from, for those whose card no event names; on a screen that opened in the
 * middle of a move (null), for those of the frame it opened on.
 */
export function causesOf(move: MoveRecord | null, shown: Frame): ReadonlyMap<GameEvent, MoveCause> {
  const { before, frames } = move ?? { before: shown, frames: [shown] };
  const causes = new Map<GameEvent, MoveCause>();
  let was = causeIn(before);
  for (const frame of frames) {
    const now = causeIn(frame);
    const from = same(was, now) ? 0 : startOf(frame.events, was, now);
    for (const [at, event] of frame.events.entries()) {
      const cause = at < from ? was : now;
      if (cause !== null) causes.set(event, cause);
    }
    was = now;
  }
  return causes;
}
