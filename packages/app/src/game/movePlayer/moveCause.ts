// Which card each part of a move came from, where its events don't say (#892): the recap (moveSummary.ts) reads events
// alone, and none names a card while a lead card resolves, while a reaction runs after the viewer's answer, or while the
// rival's side of a card the viewer played acts, or while an era's event runs (#1106). The frames do: each says which
// cards are in play, who picked them and whose program runs. What a card did with nobody choosing names its card itself. It reads the public view and works out no rule.
import type { CardId, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { madeByCard } from "./moveActor.ts";
import type { CardMade } from "./moveActor.ts";
import type { MoveRecord } from "./moveQueue.ts";
import type { MoveCause } from "./moveSummary.ts";

/** The card the viewer of `frame` played and is asked about, event or points first: no program of it runs yet. */
function orderAsked({ view, viewer }: Frame): CardId | undefined {
  const { pending, inPlay, inPlayBy } = view.public;
  const asked = pending.some((decision) => decision.kind === "rivalEventOrder" && decision.side === viewer);
  return asked && inPlayBy[0] === viewer ? inPlay[0] : undefined;
}

/** What the program running in `frame` is, for its viewer, or the card waiting for the viewer to order it; null for
 *  neither, or for a card its own event names. */
export function causeIn(frame: Frame): MoveCause | null {
  const { view, viewer } = frame;
  const { stack, inPlay, inPlayBy, playsMade } = view.public;
  const running = stack.findLast((block) => block.kind === "program");
  const card = running?.kind === "program" ? running.source : orderAsked(frame);
  if (card === undefined) return null;
  if (card === view.public.eraEvent) return { kind: "eraEvent", card };
  const at = inPlay.indexOf(card);
  if (at < 0) return { kind: "reaction", card };
  if (inPlayBy[at] === viewer) return { kind: "ownCard", card };
  return playsMade === 0 ? { kind: "lead", card } : null;
}

/** Whether both are the same card acting in the same way, or both nothing. */
export const same = (a: MoveCause | null, b: MoveCause | null): boolean => a?.kind === b?.kind && a?.card === b?.card;

/** Whether the card running in `frame` has surely given points: it is at the step that does, or past one. */
function hasGiven({ view }: Frame): boolean {
  const { stack } = view.public;
  const own = stack.slice(
    Math.max(
      0,
      stack.findLastIndex((block) => block.kind === "program"),
    ),
  );
  return own.some(({ steps, next }) => steps.slice(0, next + 1).some((step) => step.op === "spendPoints"));
}

const UNSURE: MoveCause = { kind: "unsure", card: null };

/** The draws before points a card gives: they are that card's, not the last one's. */
const DRAWS: ReadonlySet<GameEvent["kind"]> = new Set([
  "contingencyDrawn",
  "contingencyDeckReshuffled",
  "abilityRedraw",
]);

/** Some of a frame's events, with no card played, revealed or fired between them. */
type Stretch = {
  events: GameEvent[];
  /** What ran when they began; null for a card its own event names, or for nothing. */
  from: MoveCause | null;
  /** Only that can have run in them. */
  only: boolean;
  /** What to call events between two cards' points, when either card can have done them. */
  between: MoveCause | null;
};

type CauseOf = (event: CardMade) => MoveCause | null;

/**
 * What made an event of a card's own, which names its card and who played it, `before` being the frame before `frame`;
 * null when the card's own play names it. A card that has finished is no longer in play in `frame`, so what was in play
 * before it, and the events, tell a lead card from a reaction; with no frame before it, `frame` tells what it can.
 */
function madeCause(event: CardMade, frame: Frame, before: Frame | null): MoveCause | null {
  const { source: card, by } = event;
  const eraEvent =
    card === frame.view.public.eraEvent ||
    card === before?.view.public.eraEvent ||
    frame.events.some((e) => e.kind === "eraEventStarted" && e.event === card);
  if (eraEvent) return { kind: "eraEvent", card };
  if (by === frame.viewer) return { kind: "ownCard", card };
  const told = frame.events.slice(0, frame.events.indexOf(event));
  if (told.some((e) => e.kind === "triggerFired" && e.source === card)) return { kind: "reaction", card };
  const { inPlay, playsMade } = (before ?? frame).view.public;
  const played = frame.events.some((e) => e.kind === "cardPlayed" && e.card === card);
  if (played || (inPlay.includes(card) && playsMade > 0)) return null;
  const picked = frame.events.some((e) => e.kind === "openingRevealed" && e.picks.some((pick) => pick.card === card));
  if (picked || inPlay.includes(card)) return { kind: "lead", card };
  return before === null ? UNSURE : { kind: "reaction", card };
}

/** Whether `event`, made by `cause`, is the first sign in the stretch `now` of the next card running. After points it
 *  isn't: `labelStretch` gives those by what runs at the end. Nor is it in a stretch whose cards its own events name. */
const startsCard = (event: CardMade, { from, events }: Stretch, cause: MoveCause | null): boolean =>
  cause !== null && from !== null && from.card !== event.source && !events.some((e) => e.kind === "pointsSpent");

/** `frame`'s events in stretches. One frame can hold several steps: online, all those since the last poll. */
function stretchesOf({ events, viewer }: Frame, first: Omit<Stretch, "events">, causeOf: CauseOf): Stretch[] {
  let now: Stretch = { ...first, events: [] };
  const all = [now];
  for (const event of events) {
    if (event.kind === "cardPlayed") {
      const from: MoveCause | null = event.side === viewer ? { kind: "ownCard", card: event.card } : null;
      now = { events: [], from, only: true, between: null };
    } else if (event.kind === "openingRevealed") {
      const { by, card } = event.picks[0];
      now = { events: [], from: { kind: by === viewer ? "ownCard" : "lead", card }, only: false, between: UNSURE };
    } else if (event.kind === "eraEventStarted") {
      // Nothing else runs until the event has finished, so what follows is its own.
      now = { events: [event], from: { kind: "eraEvent", card: event.event }, only: true, between: null };
    } else if (event.kind === "triggerFired") now = { events: [], from: null, only: false, between: null };
    else if (madeByCard(event) && startsCard(event, now, causeOf(event))) {
      // The draws just before it are that card's too.
      const at = now.events.findLastIndex((e) => !DRAWS.has(e.kind)) + 1;
      now = { events: [...now.events.splice(at), event], from: causeOf(event), only: false, between: UNSURE };
    } else {
      now.events.push(event);
      continue;
    }
    all.push(now);
  }
  return all;
}

/** Labels a stretch that ended with `to` running. Points are given by the card then running, so what comes before the
 *  first ones is the end of what ran at the start, and what comes after the last ones is what runs at the end, when
 *  that has given any (`to`, else null). */
function labelStretch({ events, from, only, between }: Stretch, to: MoveCause | null, causes: Causes): void {
  const isSpent = (event: GameEvent) => event.kind === "pointsSpent";
  const withDraws = (at: number): number => {
    let start = at;
    while (start > 0 && DRAWS.has(events[start - 1]!.kind)) start--;
    return start;
  };
  const spent = events.findIndex(isSpent);
  const first = spent < 0 || only ? events.length : withDraws(spent);
  const last = withDraws(events.findLastIndex(isSpent));
  for (const [at, event] of events.entries()) {
    const later = to !== null && at >= last ? to : between;
    const cause = at < first ? from : later;
    if (cause !== null) causes.set(event, cause);
  }
}

type Causes = Map<GameEvent, MoveCause>;

/** Labels each event of a card's own by the card it names, whatever its stretch says. */
function labelMade(events: readonly GameEvent[], causeOf: CauseOf, causes: Causes): void {
  for (const event of events) {
    if (!madeByCard(event)) continue;
    const cause = causeOf(event);
    if (cause === null) causes.delete(event);
    else causes.set(event, cause);
  }
}

/** Labels `frame`'s events in `causes`; `before` is the frame before it, null when the screen opened on this one. */
function label(frame: Frame, before: Frame | null, causes: Causes): void {
  const now = causeIn(frame);
  const was = before === null ? null : causeIn(before);
  // One lead card follows the other, and one waiting reaction the next, with no event between them.
  const leads = before !== null && before.view.public.playsMade === 0;
  // An era's event runs alone, at a turn's start too.
  const only =
    was?.kind === "eraEvent" ||
    (before !== null && was?.kind !== "reaction" && !leads && (now === null || same(was, now)));
  const given = hasGiven(frame) ? now : null;
  // A screen can open past the points: with none in the stretch, those of the card running came before it.
  const opened = frame.events.some((event) => event.kind === "pointsSpent") ? UNSURE : (given ?? UNSURE);
  const causeOf: CauseOf = (event) => madeCause(event, frame, before);
  const stretches = stretchesOf(frame, { from: before === null ? opened : was, only, between: UNSURE }, causeOf);
  const end = stretches.at(-1)!;
  if (before !== null && stretches.length === 1 && same(was, now)) end.only = true;
  for (const stretch of stretches) labelStretch(stretch, stretch === end ? given : null, causes);
  labelMade(frame.events, causeOf, causes);
}

/**
 * The card that each event of `move` came from, for those whose card no event names, and `unsure` where the frames
 * don't tell; on a screen that opened in the middle of a move (null), for those of the frame it opened on.
 */
export function causesOf(move: MoveRecord | null, shown: Frame): ReadonlyMap<GameEvent, MoveCause> {
  const causes: Causes = new Map();
  // The move can go on from the frame a screen opened on, whose events are then in it as well.
  let last = move?.before ?? shown;
  label(last, null, causes);
  for (const frame of move?.frames ?? []) {
    label(frame, last, causes);
    last = frame;
  }
  return causes;
}
