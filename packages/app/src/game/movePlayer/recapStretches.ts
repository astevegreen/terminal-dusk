// Which parts of a move the recap tells. A move is in stretches, one side's frames each (moveFollow.ts), and several can
// end before the screen stands still on any: the recap tells all of those since the viewer's last answer, so none of the
// rival's is lost (owner, 24 Dec 2026: it stays until tapped away or the rival moves again).
import type { GameEvent, Side } from "@terminal-dusk/engine";
import { actedBy, actor, isMove, madeByCard } from "./moveActor.ts";
import type { MoveCause } from "./moveSummary.ts";

/** One side's frames' events, and whether the play going on once they showed was the viewer's own (ownPlayAfter). */
export type Stretch = { events: readonly GameEvent[]; ownPlay: boolean };

type Causes = ReadonlyMap<GameEvent, MoveCause>;

/** Whether `event` belongs to an era's event, which is nobody's move and is always told (#1106). */
export const ofEraEvent = (event: GameEvent, causes: Causes): boolean =>
  event.kind === "eraEventStarted" || causes.get(event)?.kind === "eraEvent";

/**
 * Whether `events` hold something the rival surely did itself, whoever's play they are in: a card it played, its pass,
 * its lead card, what a card of its changed with nobody choosing, or what it did in a reaction. What it did through a
 * card the viewer played is not (its cause says so).
 */
function surelyRival(events: readonly GameEvent[], viewer: Side, causes: Causes): boolean {
  let reacting = false;
  return events.some((event) => {
    if (event.kind === "triggerFired") reacting = true;
    if (event.kind === "cardPlayed") reacting = false;
    const by = actedBy(event);
    if (by === undefined || by === viewer) return false;
    const cause = causes.get(event)?.kind;
    if (cause === "ownCard" || cause === "unsure" || cause === "eraEvent") return false;
    // A change a card made names who played the card.
    if (madeByCard(event) || event.kind === "cardPlayed" || event.kind === "playPassed") return true;
    return cause === "lead" || cause === "reaction" || (reacting && isMove(event));
  });
}

/** Whether a stretch with nothing surely the rival's is still its move, for `viewer`. */
function rivalsStretch(events: readonly GameEvent[], viewer: Side, ownPlay: boolean): boolean {
  if (ownPlay && actor(events) === viewer) return false;
  // A move is its first event's side's: one that began with the viewer's own event (a card of theirs whose event then
  // touches the rival) is theirs, and the rival's stays the rival's when it ends by giving the viewer points to spend.
  // What a card of the viewer's did with nobody choosing is no action of theirs: it starts and ends no move.
  const first = events.find((e) => actedBy(e) !== undefined && isMove(e) && (!madeByCard(e) || actedBy(e) !== viewer));
  return first !== undefined && actedBy(first) !== viewer;
}

/** The events of `stretch` that the recap for `viewer` is made of, where `its` says whether it is the rival's move: all
 *  of them then, else only those of an era's event. */
function partOf(
  stretch: Stretch,
  causes: Causes,
  its: (events: readonly GameEvent[]) => boolean,
): readonly GameEvent[] {
  const { events } = stretch;
  if (its(events.filter((event) => !ofEraEvent(event, causes)))) return events;
  return events.filter((event) => ofEraEvent(event, causes));
}

/** What of the move's newest stretch the recap tells. */
export const toldOf = (stretch: Stretch, viewer: Side, causes: Causes): readonly GameEvent[] =>
  partOf(
    stretch,
    causes,
    (events) => surelyRival(events, viewer, causes) || rivalsStretch(events, viewer, stretch.ownPlay),
  );

/**
 * What of a stretch before the newest one the recap tells. In the viewer's own play only what is surely the rival's
 * counts, and in the rival's a stretch that changed nothing (it was only given points) leaves the last recap in place.
 */
export const toldOfEarlier = (stretch: Stretch, viewer: Side, causes: Causes): readonly GameEvent[] =>
  partOf(stretch, causes, (events) => {
    if (surelyRival(events, viewer, causes)) return true;
    const changed = events.some((e) => e.kind !== "pointsSpent" && actedBy(e) !== undefined && actedBy(e) !== viewer);
    return !stretch.ownPlay && changed && rivalsStretch(events, viewer, false);
  });
