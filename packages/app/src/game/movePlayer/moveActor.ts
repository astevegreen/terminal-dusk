// Who made a move (#892; Decision (architect) on #892): the side of the last event whose side is the one acting. The move
// queue uses it to tell one side's move from the next, the move summary to say whose move it was, and the log to start a
// group. The one rule for all of them: `actedBy`.
import type { CardId, GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";

/**
 * The event kinds whose `side` is not who acted: a shown hand's `side` is whose hand it was, and a draw's is who drew,
 * which at turn end is the refill and no part of the move.
 * Every other kind that has a side (points spent, influence placed, realign, intervene, pass, tech race, an ability's
 * redraw, ready or bonus, a crisis) names the acting side.
 */
const NOT_THE_ACTOR: ReadonlySet<GameEvent["kind"]> = new Set([
  "handRevealed",
  "handRevealedHidden",
  "cardDrawn",
  "cardDrawnHidden",
]);

type EventOf<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;
/** What a card's event did with nobody choosing: a fixed change of influence, or a move of the score track. */
export type CardMade = EventOf<"influenceChanged"> | (EventOf<"scoreChanged"> & { source: CardId });

/**
 * Whether a card's event made `event` with nobody choosing; its `by` is then who played the card. It is part of that
 * side's move, but where anything else says who acted, that decides whose move it is: a reaction of the viewer's own
 * card can end the rival's play. A scoreChanged that names no card is a scoring's, a crisis's or a Credibility gap's.
 */
export const madeByCard = (event: GameEvent): event is CardMade =>
  event.kind === "influenceChanged" || (event.kind === "scoreChanged" && event.source !== undefined);

/**
 * The side that acted in `event`, or undefined when it names none or names someone else (see NOT_THE_ACTOR). A discard's
 * `side` is the hand's owner, the victim of a random or rival-chosen one, and a card's change of influence names whose
 * influence it is: their `by` is who acted, as it is for a card's move of the score.
 */
export const actedBy = (event: GameEvent): Side | undefined => {
  if (event.kind === "cardsDiscarded" || madeByCard(event)) return event.by;
  return "side" in event && !NOT_THE_ACTOR.has(event.kind) ? event.side : undefined;
};

/** Who acted in each of `events` that says so; those nobody chose count only when there is no other. */
function actorsOf(events: readonly GameEvent[]): Side[] {
  const sides = (list: readonly GameEvent[]): Side[] => list.flatMap((event) => actedBy(event) ?? []);
  const choosing = sides(events.filter((event) => !madeByCard(event)));
  return choosing.length > 0 ? choosing : sides(events);
}

/** The side that acted first in `events`: whose move they are, whatever they end on. */
export const firstActor = (events: readonly GameEvent[]): Side | undefined => actorsOf(events)[0];

/** A draw and what can come with it, none of which says whose action it is for: an intervention or a realignment tells
 *  its side only after its draws, and in a realignment both sides draw, so a redraw can be the other side's. */
const DRAWING: ReadonlySet<GameEvent["kind"]> = new Set([
  "contingencyDrawn",
  "contingencyDeckReshuffled",
  "abilityRedraw",
]);

/** The side acting at the event `index` of `events`: for a draw, the side of the result it leads to; otherwise, or for
 *  a card's draw, the last one to act by then, or else the first to act after. Undefined when no event names a side. */
export function actorAt(events: readonly GameEvent[], index: number): Side | undefined {
  const asked = events[index]!;
  if (madeByCard(asked)) return asked.by;
  const at = events.slice(index).find((event) => !DRAWING.has(event.kind));
  const forDraw = DRAWING.has(events[index]!.kind) && at !== undefined ? actedBy(at) : undefined;
  if (forDraw !== undefined && at?.kind !== "cardPlayed") return forDraw;
  const acts = (list: readonly GameEvent[]) => list.filter((event) => !DRAWING.has(event.kind));
  return actor(acts(events.slice(0, index + 1))) ?? firstActor(acts(events.slice(index + 1)));
}

/** The kinds that make a side's move, as against the draws and markers around it. */
const MOVE_KINDS: ReadonlySet<GameEvent["kind"]> = new Set([
  "cardPlayed",
  "pointsSpent",
  "influencePlaced",
  "realigned",
  "intervened",
  "playPassed",
  "cardsDiscarded",
  "techRaceAttempted",
]);

/** Whether `event` makes a side's move: something it chose, or what a card of its did. */
export const isMove = (event: GameEvent): boolean => MOVE_KINDS.has(event.kind) || madeByCard(event);

/** Whether `event` is one of the rival's own moves, seen by the player `viewer`. */
const rivalMoved = (event: GameEvent, viewer: Side): boolean => {
  const by = actedBy(event);
  return by !== undefined && by !== viewer && isMove(event);
};

/**
 * Whether the play going on once `frame` shows is, or may be, the viewer's own, from whether it was before it. A rival
 * card the viewer plays has the rival acting in the viewer's own play, which the events alone can't tell from the
 * rival's move. A card played says whose play it is, and the lead cards' reveal says whose lead goes first. Nothing
 * marks where the first lead ends and the second starts, but while a lead card resolves the frame says who picked it
 * (`inPlayBy`; before the first play, with the card's program on the stack: a card picked face up fills it as well).
 */
export function ownPlayAfter(own: boolean, frame: Frame): boolean {
  const { events, viewer } = frame;
  // No card is played in the opening, so what the rival places there is in no play of the viewer's.
  if (viewer === "spectator" || frame.view.public.opening !== undefined) return false;
  let now = own;
  for (const event of events) {
    if (event.kind === "openingRevealed") now = event.picks[0]?.by === viewer;
    if (event.kind === "cardPlayed") now = event.side === viewer;
  }
  const { playsMade, stack, inPlayBy } = frame.view.public;
  const lead = playsMade === 0 && stack.length > 0 ? inPlayBy[0] : undefined;
  if (lead === undefined || lead === null) return now;
  if (lead !== viewer) return false;
  // The rival's lead card can end in the frame the viewer's starts in: what the frame shows is then still the rival's.
  return now || !events.some((event) => rivalMoved(event, viewer));
}

/**
 * Whether a screen that opens on `frame` (a reload, another viewer) may be in the viewer's own play, before events say
 * more (ownPlayAfter): not when the view names the rival as who played the card in play, or, where it names nobody (a
 * card played for its points), when the game waits on the rival alone.
 */
export function openedInOwnPlay({ viewer, view }: Frame): boolean {
  const { inPlayBy, pending } = view.public;
  const player = inPlayBy[0];
  if (player !== undefined && player !== null) return player === viewer;
  return pending.length === 0 || pending.some((decision) => decision.side === viewer);
}

/** Whether `event` is an era's event starting (#1106), or a change it made itself, which no side did. */
const ofEraEvent = (event: GameEvent): boolean =>
  event.kind === "eraEventStarted" || (madeByCard(event) && event.by === undefined);

/**
 * The events a new move starts from. In the rival's play the viewer's own last action can come in the same frame: the
 * rival's move starts at the rival's first own event, or at an era's event before it, which the recap tells too. All of
 * them in the viewer's play, or with nothing of either.
 */
export function moveEvents(frame: Frame, ownPlay: boolean): readonly GameEvent[] {
  const { events, viewer } = frame;
  if (ownPlay || viewer === "spectator") return events;
  const from = events.findIndex((event) => ofEraEvent(event) || rivalMoved(event, viewer));
  return from <= 0 ? events : events.slice(from);
}

/** The side that acted last in `events`. */
export const actor = (events: readonly GameEvent[]): Side | undefined => actorsOf(events).at(-1);
