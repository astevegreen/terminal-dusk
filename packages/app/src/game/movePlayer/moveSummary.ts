// "What just happened" (#892; docs/proposals/visible-events.md, piece 8): the recap that stays after the rival's move
// until it is tapped away (owner, 24 Dec 2026), built from the move's own events and nothing else (Decision (architect)
// on #892): a line for each card played, with the points spent and the influence they placed, then a line for each
// intervention and realignment with its draw, and for whatever else a draw or an event did.
import type { CardId, CountryId, GameEvent, PlayUse, Side, Viewer } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../../displayText.ts";
import type { GameNames } from "../../displayText.ts";
import { logLine } from "../../eventPresentation.ts";
import { actedBy, madeByCard } from "./moveActor.ts";
import { same } from "./moveCause.ts";
import { ofEraEvent, toldOf, toldOfEarlier } from "./recapStretches.ts";
import type { Stretch } from "./recapStretches.ts";

const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");

const pointsText = (points: number): string => `${points} point${points === 1 ? "" : "s"}`;

/** "played Marshall Plan for its event", "played Marshall Plan for 3 points", or "played for 3 points" with no card. */
function playedText(card: string | null, as: PlayUse, points: number | undefined): string {
  const named = card === null ? "played" : `played ${card}`;
  if (as === "event") return `${named} for its event`;
  if (points === undefined) return `${named} for its points`;
  return `${named} for ${pointsText(points)}`;
}

/** What an intervention or a realignment took and gave: "LIO -1, SAE +2", or "no change". */
function changeText(changes: readonly [Side, number][]): string {
  const made = changes.filter(([, amount]) => amount !== 0);
  if (made.length === 0) return "no change";
  return made.map(([side, amount]) => `${SIDE_NAME[side]} ${amount > 0 ? "+" : "-"}${Math.abs(amount)}`).join(", ");
}

/** The events told in the game log's own words, beside what a card did with nobody choosing (madeByCard). */
const TOLD: ReadonlySet<GameEvent["kind"]> = new Set(["contingencyDrawn", "techRaceAttempted", "cardsDiscarded"]);

/** How many draws each result settles: its own line tells them, so the draws have none. */
const DRAWS_FOR: Partial<Record<GameEvent["kind"], number>> = {
  intervened: 1,
  techRaceAttempted: 1,
  escalationCrisis: 1,
  realigned: 2,
};

/** The draws in `trail` that a later result settled, with any 1 that an ability set aside before one of them. */
function settledDraws(trail: readonly GameEvent[]): ReadonlySet<GameEvent> {
  const settled = new Set<GameEvent>();
  trail.forEach((result, at) => {
    let left = DRAWS_FOR[result.kind] ?? 0;
    for (let i = at - 1; i >= 0 && left > 0; i--) {
      const event = trail[i]!;
      if (event.kind !== "contingencyDrawn" || settled.has(event)) continue;
      settled.add(event);
      const before = trail.slice(0, i).findLast((e) => e.kind !== "contingencyDeckReshuffled");
      if (before?.kind !== "abilityRedraw") left -= 1;
    }
  });
  return settled;
}

/** An event of `side`'s move as a line of its own, or null when it has none. */
function eventLine(event: GameEvent, side: Side, names: GameNames): string | null {
  if (event.kind === "intervened") {
    const changes = changeText([
      [other(side), -event.removed],
      [side, event.added],
    ]);
    return `Intervened in ${names.country(event.country)}, drew ${event.draw}: ${changes}.`;
  }
  if (event.kind === "realigned") {
    const { totals, loser, removed } = event;
    const changes = changeText(loser === null ? [] : [[loser, -removed]]);
    return `Realigned ${names.country(event.country)}, ${totals[side]} to ${totals[other(side)]}: ${changes}.`;
  }
  // What the crisis then did is in the log; the recap only names the draw.
  if (event.kind === "escalationCrisis") return `Crisis: ${SIDE_NAME[event.side]} drew ${event.value}.`;
  return TOLD.has(event.kind) || madeByCard(event) ? logLine(event, names) : null;
}

const possessive = (name: string): string => (name.endsWith("s") ? `${name}'` : `${name}'s`);

/**
 * A card that acts though no event names it, as only the frames can tell (moveCause.ts): the rival's lead card (`lead`),
 * a reaction that fired before the viewer's last answer (`reaction`), or the rival's side of a card the viewer played
 * (`ownCard`), which is no move of the rival's, or the event an era started with (`eraEvent`, #1106), which is nobody's.
 * `unsure` when the frames don't tell which of several cards acted.
 */
export type MoveCause =
  { kind: "lead" | "reaction" | "ownCard" | "eraEvent"; card: CardId } | { kind: "unsure"; card: null };
type Causes = ReadonlyMap<GameEvent, MoveCause>;

/** One cause in the move: a card played, a card's reaction (or several, fired together), or neither (the lead card), with what followed from it. */
type Part = {
  played: Extract<GameEvent, { kind: "cardPlayed" }> | null;
  reactions: Extract<GameEvent, { kind: "triggerFired" }>[];
  /** The card acting, where no event names it. */
  cause: MoveCause | null;
  spent: number | null;
  /** The rival passed. */
  passed: boolean;
  /** The rival acted in it. */
  theirs: boolean;
  /** Influence placed, by country, in the order first touched. */
  placed: Map<CountryId, number>;
  lines: string[];
};
const part = (played: Part["played"], cause: MoveCause | null = null): Part => ({
  played,
  cause,
  reactions: [],
  spent: null,
  passed: false,
  theirs: false,
  placed: new Map(),
  lines: [],
});
const isEmpty = (p: Part): boolean =>
  p.played === null && !p.passed && p.spent === null && p.placed.size === 0 && p.lines.length === 0;

/** The part `event` starts, or null when it goes on with `now`. */
function startedBy(event: GameEvent, now: Part, causes: Causes): Part | null {
  if (event.kind === "cardPlayed") return part(event);
  // A pass is a line of its own, and nothing that follows it goes under it.
  if (event.kind === "playPassed" || (now.passed && (event.kind === "pointsSpent" || event.kind === "influencePlaced")))
    return part(null);
  if (event.kind !== "triggerFired") {
    const cause = causes.get(event);
    // Reactions fired together share their part, whichever of them runs.
    if (cause === undefined || same(cause, now.cause)) return null;
    return now.reactions.some((r) => r.source === cause.card) ? null : part(null, cause);
  }
  return isEmpty(now) && now.reactions[0]?.hook === event.hook ? null : part(null);
}

/** Adds what `event` did to the part it is in. */
function addTo(p: Part, event: GameEvent): void {
  if (event.kind === "triggerFired") p.reactions.push(event);
  if (event.kind === "playPassed") p.passed = true;
  if (event.kind === "pointsSpent") p.spent = (p.spent ?? 0) + event.amount;
  if (event.kind === "influencePlaced") p.placed.set(event.country, (p.placed.get(event.country) ?? 0) + 1);
}

/** What `side` did in `trail`, one part for each cause; a reaction that did nothing is left out. Reactions fired
 *  together share a part: the game says all their names first, and nothing then says which of them did what. */
function partsOf(trail: readonly GameEvent[], side: Side, names: GameNames, causes: Causes): Part[] {
  const first = part(null);
  const parts: Part[] = [first];
  let now = first;
  const settled = settledDraws(trail);
  for (const event of trail) {
    const by = actedBy(event);
    // A card the viewer plays ends the part before it: what follows is not the rival's earlier card's.
    if (event.kind === "cardPlayed" && by !== side) {
      now = part(null);
      parts.push(now);
    }
    const theirs = by === undefined || by === side;
    const started = theirs || causes.has(event) ? startedBy(event, now, causes) : null;
    if (started !== null) parts.push(started);
    now = started ?? now;
    if (!theirs) continue;
    now.theirs ||= by === side;
    addTo(now, event);
    const line = settled.has(event) ? null : eventLine(event, side, names);
    if (line !== null) now.lines.push(line);
  }
  // Without the rival in it, a part says nothing of the rival's move (a draw of the viewer's own card).
  const told = parts.filter((p) => !isEmpty(p) && p.theirs);
  return told.length === 0 ? [first] : told;
}

/** What was done for a side when nothing tells which card did it: it names none, and doesn't call it that side's play. */
function unsureText(name: string, spent: number | null, where: string): string {
  if (where !== "") return `For ${name}: ${where}.`;
  return spent === null ? `${name}'s move.` : `${name} got ${pointsText(spent)} to spend.`;
}

/** "Alderland +1, Cedaria +2", or "" for none. */
const placedText = (placed: ReadonlyMap<CountryId, number>, names: GameNames): string =>
  [...placed].map(([id, amount]) => `${names.country(id)} +${amount}`).join(", ");

const causeText = ({ kind, card }: Exclude<MoveCause, { kind: "unsure" }>, name: string, names: GameNames): string => {
  if (kind === "lead") return `${name}'s lead card, ${names.card(card)}`;
  return `${possessive(names.card(card))} ${kind === "reaction" ? "reaction" : "event"}`;
};

/** A part's first line: its cause, and the influence it placed. */
function headOf({ played, reactions, cause, spent, passed, placed }: Part, side: Side, names: GameNames): string {
  const name = SIDE_NAME[side];
  if (passed) return `${name} passed.`;
  const where = placedText(placed, names);
  const end = where === "" ? "." : `: ${where}.`;
  if (played !== null) return `${name} ${playedText(names.card(played.card), played.as, spent ?? undefined)}${end}`;
  // A card can have two reactions fire together: it is named once.
  const reacted = [...new Set(reactions.map((r) => names.card(r.source)))];
  if (reacted.length === 1) return `${possessive(reacted[0]!)} reaction${end}`;
  if (reacted.length > 1) return `Reactions (${reacted.join(", ")})${end}`;
  if (cause?.kind === "unsure") return unsureText(name, spent, where);
  if (cause !== null) return `${causeText(cause, name, names)}${end}`;
  return spent === null ? `${name}'s move${end}` : `${name} ${playedText(null, "points", spent)}${end}`;
}

/**
 * An era's event, told under its own name and never as a side's play (#1106): that it happens, what it changed in the
 * log's words, and where the rival placed its points. The viewer's own placing is not told back to them.
 */
function eraEventLines(events: readonly GameEvent[], viewer: Side, names: GameNames, causes: Causes): string[] {
  const lines: string[] = [];
  const placed = new Map<CountryId, number>();
  let card: CardId | null = null;
  for (const event of events) {
    card = causes.get(event)?.card ?? card;
    if (event.kind === "eraEventStarted" || TOLD.has(event.kind) || madeByCard(event))
      lines.push(logLine(event, names));
    if (event.kind === "influencePlaced" && event.side !== viewer)
      placed.set(event.country, (placed.get(event.country) ?? 0) + 1);
  }
  if (card !== null && placed.size > 0)
    lines.push(`${names.card(card)}, ${SIDE_NAME[other(viewer)]} placed: ${placedText(placed, names)}.`);
  return lines;
}

/**
 * The recap, in lines, of the rival's move for `viewer`, or null when there is none to tell: the viewer's own move, a
 * spectator's view, or no move at all. "SAE played Marshall Plan for 3 points: Poland +1, Ukraine +2."; "SAE played
 * Marshall Plan for its event."; "Intervened in Poland, drew 5: LIO -1, SAE +2."; "SAE's lead card, Marshall Plan:
 * Poland +1."; "SAE played for 3 points." when nothing says which card; "SAE passed." when it had no card. `events` are
 * those of the move's newest stretch and `ownPlay` says whether the play going on after it is the viewer's own
 * (ownPlayAfter); `earlier` are the stretches before it that no answer of the viewer's followed, told first. Which of
 * them are the rival's to tell is recapStretches.ts's rule. What a card of the viewer's did for the rival is told
 * beside the rival's own move, under the card's name ("Oslo Accords' event: Poland +1."), and never alone. An era's
 * event (#1106) is told apart, under its own name, whoever moved: "September 11 happens."
 */
export function moveSummary(
  events: readonly GameEvent[],
  viewer: Viewer,
  names: GameNames,
  ownPlay = false,
  causes: Causes = new Map(),
  earlier: readonly Stretch[] = [],
): string[] | null {
  if (viewer === "spectator") return null;
  const told = [
    ...earlier.flatMap((stretch) => toldOfEarlier(stretch, viewer, causes)),
    ...toldOf({ events, ownPlay }, viewer, causes),
  ];
  const ofEvent = (event: GameEvent): boolean => ofEraEvent(event, causes);
  const first = told.findIndex(ofEvent);
  // The rival's moves before an era's event are told before it, and those after it after.
  const sides = (first < 0 ? [told] : [told.slice(0, first), told.slice(first)]).map((list) => {
    const rest = list.filter((event) => !ofEvent(event));
    return rest.length === 0 ? [] : partsOf(rest, other(viewer), names, causes);
  });
  // What the rival did through the viewer's cards is told only beside a move of its own.
  const alone = sides.flat().every((p) => p.cause?.kind === "ownCard");
  const [before = [], after = []] = sides.map((parts) =>
    alone ? [] : parts.flatMap((p) => [headOf(p, other(viewer), names), ...p.lines]),
  );
  const event = first < 0 ? [] : eraEventLines(told.filter(ofEvent), viewer, names, causes);
  const lines = [...before, ...event, ...after];
  return lines.length === 0 ? null : lines;
}
