// The card being played (#891, step 6 of #883; docs/proposals/visible-events.md, piece 2). On the beat of a
// `cardPlayed` the card shows face up, large, in the middle of the screen with how it is used ("for its event", "for 3
// points"), holds, then folds down into the card in play's tab (playedCardLarge.tsx). A rival's card always shows; the
// viewer's own only at Slow (they chose it). Its beat is longer than another event's, as a draw's is (#888), so the
// card can be read. Pure: what the beat shows comes from the frame's own events, never from comparing two states.
import type { CardId, GameEvent, PlayUse, Side } from "@terminal-dusk/engine";
import { drawLength } from "./contingencyDraw.ts";
import { beatMs, ownBeatMs } from "./moveSpeed.ts";
import type { MoveSpeed } from "./moveSpeed.ts";

/** A shown card's beat lasts this many times another event's: it comes up, holds to be read, and folds away. */
export const CARD_BEATS = 3;

/** The card a beat shows large: whose play, which card, its use, and the points it spent, when its frame says. */
export type CardShown = { side: Side; card: CardId; as: PlayUse; points: number | null };

type BeatLike = { event: GameEvent; own: boolean };

/** True when the beat of `event` shows its card large: a card played, the rival's at any speed, the viewer's at Slow. */
export const showsCard = (beat: BeatLike, speed: MoveSpeed): boolean =>
  beat.event.kind === "cardPlayed" && (!beat.own || speed === "slow");

/**
 * How long a beat lasts at `speed`: a draw's is longer (#888); a card shown large lasts CARD_BEATS of a rival's beat
 * (the viewer's own card at Slow too, so it does not flash by); every other event, one beat, the viewer's own at Fast.
 */
export function beatLength(beat: BeatLike, speed: MoveSpeed): number {
  if (showsCard(beat, speed)) return beatMs(speed) * CARD_BEATS;
  return drawLength(beat.event, beat.own ? ownBeatMs(speed) : beatMs(speed));
}

/**
 * The points the card played at `index` spent: the side's `pointsSpent` after it, up to the next card played, added
 * up (a modifier or an ability may change them). Null when the frame has none (the points come in a later frame).
 */
function pointsAfter(events: readonly GameEvent[], index: number, side: Side): number | null {
  let sum: number | null = null;
  for (const event of events.slice(index + 1)) {
    if (event.kind === "cardPlayed") break;
    if (event.kind === "pointsSpent" && event.side === side) sum = (sum ?? 0) + event.amount;
  }
  return sum;
}

/** What the beat of the event at `index` of `events` shows large, or null when it shows no card at `speed`. */
export function cardShown(
  beat: BeatLike & { index: number },
  events: readonly GameEvent[],
  speed: MoveSpeed,
): CardShown | null {
  const { event } = beat;
  if (event.kind !== "cardPlayed" || !showsCard(beat, speed)) return null;
  const points = event.as === "points" ? pointsAfter(events, beat.index, event.side) : null;
  return { side: event.side, card: event.card, as: event.as, points };
}

/** How the card is used, in words: "for its event", "for 3 points", "for 1 point", or "for its points" when the
 *  frame does not say how many. */
export function usedFor(shown: Pick<CardShown, "as" | "points">, printed: number | undefined): string {
  if (shown.as === "event") return "for its event";
  const points = shown.points ?? printed;
  if (points === undefined) return "for its points";
  return `for ${points} point${points === 1 ? "" : "s"}`;
}
