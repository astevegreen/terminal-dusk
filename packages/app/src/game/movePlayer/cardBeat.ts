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

/** The opening bid's reveal lasts this many beats (3.5 s at Normal), so it is still there 2 s after the bid (#1086). */
export const OPENING_BID_BEATS = 5;

/** The viewer's own result that a draw decided stays this long at Slow and Normal (owner, 23 Dec 2026), in ms. */
export const OWN_RESULT_MS = 2000;

/** The results a Contingency draw decides: an intervention, a realignment and a tech race attempt. */
const DRAWN_RESULTS: ReadonlySet<GameEvent["kind"]> = new Set(["intervened", "realigned", "techRaceAttempted"]);

/** The card a beat shows large: whose play, which card, its use, the points it spent when its frame says, and whether
 *  it is the viewer's own play (its face then shows the points the hand showed, modifiers and all, #914). */
export type CardShown = { side: Side; card: CardId; as: PlayUse; points: number | null; own: boolean };

type BeatLike = { event: GameEvent; own: boolean };

/** True when the beat of `event` shows its card large: a card played, the rival's at any speed, the viewer's at Slow. */
export const showsCard = (beat: BeatLike, speed: MoveSpeed): boolean =>
  beat.event.kind === "cardPlayed" && (!beat.own || speed === "slow");

/**
 * How long a beat lasts at `speed`: a draw's is longer (#888); a card shown large lasts CARD_BEATS of a rival's beat
 * (the viewer's own card at Slow too, so it does not flash by); the viewer's own result that a draw decided,
 * OWN_RESULT_MS, but not when they chose Fast; every other event, one beat, the viewer's own at Fast.
 */
export function beatLength(beat: BeatLike, speed: MoveSpeed): number {
  if (showsCard(beat, speed)) return beatMs(speed) * CARD_BEATS;
  // The opening's bid is the payoff of the player's first choice: it stays long enough to read (#1086), for the viewer's
  // own bid too. Tapping or Skip still moves on. Fast keeps its one quick beat: a player who chose it wants no hold,
  // and a long hold would leave keyboard focus off the page for over half a second (keyboard.e2e).
  if (beat.event.kind === "openingBid" && speed !== "fast") return beatMs(speed) * OPENING_BID_BEATS;
  if (beat.own && DRAWN_RESULTS.has(beat.event.kind) && (speed === "slow" || speed === "normal")) return OWN_RESULT_MS;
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
  return { side: event.side, card: event.card, as: event.as, points, own: beat.own };
}

/**
 * How the card is used, in words: "for its event", "for 3 points", "for 1 point", or "for its points" when the frame
 * does not say how many, as the log's line says (a modifier may change the printed number, so it is never guessed).
 */
export function usedFor(shown: Pick<CardShown, "as" | "points">): string {
  if (shown.as === "event") return "for its event";
  if (shown.points === null) return "for its points";
  return `for ${shown.points} point${shown.points === 1 ? "" : "s"}`;
}

/** The card in play's tab's height and the space the map keeps at its left, in CSS px at 1280x800 (playedCard.css);
 *  both grow with the furniture (--ui-px). */
const TAB = { left: 8, height: 48 };

type Box = { left: number; top: number; width: number; height: number };

/**
 * The point a large card folds to: the middle of the card in play's tab `tab` when one shows, or else the place the
 * tab takes, at the left end of the bottom bar `bottom`, just above it, scaled by `px` (the screen's --ui-px); none
 * without either.
 */
export function foldPoint(
  tab: Box | undefined,
  bottom: Box | undefined,
  px: number,
): { x: number; y: number } | undefined {
  if (tab !== undefined) return { x: tab.left + tab.width / 2, y: tab.top + tab.height / 2 };
  if (bottom === undefined) return undefined;
  return { x: bottom.left + (TAB.left + TAB.height) * px, y: bottom.top - (TAB.height / 2) * px };
}
