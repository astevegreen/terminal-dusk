// "What just happened" (#892; docs/proposals/visible-events.md, piece 8): the one line that stays under the banner after
// the rival's move, built from the move's own events and nothing else (Decision (architect) on #892). It names the side,
// the card played (the engine's cardPlayed, #890; named here since #891), the points spent and each country's change in
// the side's influence, in the log's wording.
import type { CardId, CountryId, GameEvent, PlayUse, Side, Viewer } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../../displayText.ts";
import { actedBy, actor } from "./moveActor.ts";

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

/** One country's change to a side's influence: `+2`, or `-1` for the side's own loss. */
type Change = { country: CountryId; side: Side; amount: number };

const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** The changes each event of `side` made to influence, one for each country and side, in the order first touched. */
function changesOf(events: readonly GameEvent[], side: Side): Change[] {
  const sums = new Map<string, Change>();
  const add = (country: CountryId, of: Side, amount: number): void => {
    if (amount === 0) return;
    const key = `${country} ${of}`;
    const have = sums.get(key);
    sums.set(key, { country, side: of, amount: (have?.amount ?? 0) + amount });
  };
  for (const event of events) {
    if (actedBy(event) !== side) continue;
    if (event.kind === "influencePlaced") add(event.country, side, 1);
    else if (event.kind === "intervened") {
      add(event.country, side, event.added);
      add(event.country, other(side), -event.removed);
    } else if (event.kind === "realigned" && event.loser !== null) add(event.country, event.loser, -event.removed);
  }
  return [...sums.values()].filter((change) => change.amount !== 0);
}

/** A change in words: "Poland +1" for the side's own gain, "Poland (LIO -2)" for a loss, which is whoever lost it. */
function changeText(change: Change, side: Side, country: (id: CountryId) => string): string {
  const amount = `${change.amount > 0 ? "+" : "-"}${Math.abs(change.amount)}`;
  if (change.side === side && change.amount > 0) return `${country(change.country)} ${amount}`;
  return `${country(change.country)} (${SIDE_NAME[change.side]} ${amount})`;
}

/** Names for the summary: each country's, and each card's. */
export type SummaryNames = { country: (id: CountryId) => string; card: (id: CardId) => string };

/** "played Marshall Plan for its event", "played Marshall Plan for 3 points", or "played for 3 points" with no card. */
function playedText(card: string | null, as: PlayUse, points: number | undefined): string {
  const named = card === null ? "played" : `played ${card}`;
  if (as === "event") return `${named} for its event`;
  if (points === undefined) return `${named} for its points`;
  return `${named} for ${points} point${points === 1 ? "" : "s"}`;
}

/**
 * The summary of the move whose events are `events`, for `viewer`, or null when it is not the rival's: the viewer's own
 * move, a spectator's view, or no move at all. "SAE played Marshall Plan for 3 points: Poland +1, Ukraine +2."; "SAE
 * played Marshall Plan for its event: Poland +1."; "SAE played for 3 points." when the trail does not say which card;
 * "SAE's move: Poland +1." with no card and no points; "SAE's move." with no country changed either; "SAE passed." when
 * it had no card. A move that plays two cards names the first. `ownPlay`: the
 * play is the viewer's own (ownPlayAfter), so once they act it is theirs, though the card's event acted for the rival.
 */
export function moveSummary(
  events: readonly GameEvent[],
  viewer: Viewer,
  names: SummaryNames,
  ownPlay = false,
): string | null {
  if (ownPlay && actor(events) === viewer) return null;
  // The viewer's own last action can come with the rival's answer: the rival's move starts at the card it played.
  const answer = events.findIndex((event) => event.kind === "cardPlayed" && event.side !== viewer);
  const own = events.findIndex((event) => MOVE_KINDS.has(event.kind) && actedBy(event) === viewer);
  const trail = own >= 0 && own < answer ? events.slice(answer) : events;
  // A move is its first event's side's: one that began with the viewer's own event (a card of theirs whose event then
  // touches the rival) is theirs, and the rival's stays the rival's when it ends by giving the viewer points to spend.
  const first = trail.find((event) => actedBy(event) !== undefined && MOVE_KINDS.has(event.kind));
  const side = first === undefined ? undefined : actedBy(first);
  if (side === undefined || viewer === "spectator" || side === viewer) return null;
  const mine = trail.filter((event) => actedBy(event) === side);
  const name = SIDE_NAME[side];
  if (mine.some((event) => event.kind === "playPassed")) return `${name} passed.`;
  const card = mine.find((event) => event.kind === "cardPlayed");
  // A move can spend points more than once (a card, then an ability's bonus): they add up.
  const spends = mine.filter((event) => event.kind === "pointsSpent");
  const spent = spends.length === 0 ? undefined : spends.reduce((sum, e) => sum + e.amount, 0);
  const changes = changesOf(trail, side).map((change) => changeText(change, side, names.country));
  const where = changes.length === 0 ? "." : `: ${changes.join(", ")}.`;
  if (card === undefined && spent === undefined) return `${name}'s move${where}`;
  const played =
    card === undefined ? playedText(null, "points", spent) : playedText(names.card(card.card), card.as, spent);
  return `${name} ${played}${where}`;
}
