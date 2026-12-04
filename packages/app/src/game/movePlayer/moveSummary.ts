// "What just happened" (#892; docs/proposals/visible-events.md, piece 8): the one line that stays under the banner after
// the rival's move, built from the move's own events and nothing else (Decision (architect) on #892). It names the side,
// the points spent and each country's change in the side's influence, in the log's wording. No event says which card
// was played yet (#890), so the line leaves the card out until it does; that is the one place to add it.
import type { CountryId, GameEvent, Side, Viewer } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../../displayText.ts";
import { actedBy, actor } from "./moveActor.ts";

/** The kinds that make a side's move, as against the draws and markers around it. */
const MOVE_KINDS: ReadonlySet<GameEvent["kind"]> = new Set([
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

/**
 * The summary of the move whose events are `trail`, for `viewer`, or null when it is not the rival's: the viewer's own
 * move, a spectator's view, or no move at all. "SAE played for 3 points: Poland +1, Ukraine +2."; "SAE's move: Poland
 * +1." with no points spent; "SAE's move." with no country changed; "SAE passed." when it had no card.
 */
export function moveSummary(
  trail: readonly GameEvent[],
  viewer: Viewer,
  country: (id: CountryId) => string,
): string | null {
  const side = actor(trail);
  if (side === undefined || viewer === "spectator" || side === viewer) return null;
  // A move that began with the viewer's own event (a card of theirs whose event then touches the rival) is theirs.
  const first = trail.find((event) => actedBy(event) !== undefined && MOVE_KINDS.has(event.kind));
  if (first !== undefined && actedBy(first) !== side) return null;
  const mine = trail.filter((event) => actedBy(event) === side);
  if (!mine.some((event) => MOVE_KINDS.has(event.kind))) return null;
  const name = SIDE_NAME[side];
  if (mine.some((event) => event.kind === "playPassed")) return `${name} passed.`;
  // A move can spend points more than once (a card, then an ability's bonus): they add up.
  const spends = mine.filter((event) => event.kind === "pointsSpent");
  const spent = spends.length === 0 ? undefined : { amount: spends.reduce((sum, e) => sum + e.amount, 0) };
  const changes = changesOf(trail, side).map((change) => changeText(change, side, country));
  const where = changes.length === 0 ? "" : `${changes.join(", ")}.`;
  if (spent === undefined) return changes.length === 0 ? `${name}'s move.` : `${name}'s move: ${where}`;
  const points = `${spent.amount} point${spent.amount === 1 ? "" : "s"}`;
  return changes.length === 0 ? `${name} played for ${points}.` : `${name} played for ${points}: ${where}`;
}
