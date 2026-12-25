// Whose turn it is, at a glance (#771; docs/design/screen-layout.md, note 5 and principle 8): which sides are to move,
// the thin banner's line when the viewer is not, and how full a side's deadline ring is. Plain functions of the
// frame's public part and the clock, so they are tested as tables; the strip, the map and the banner draw them.
import { SIDES } from "@terminal-dusk/engine";
import type { DecisionKind, PublicState, Side, Viewer } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../sideName.ts";

type Turn = Pick<PublicState, "pending" | "status" | "eraEvent">;

/**
 * The sides to move: each side with a pending decision, in the sides' order. Both during a simultaneous pick; a side
 * that has answered its part has no pending decision left, so it is no longer to move. None once the game is over.
 */
export function sidesToMove(pub: Turn): Side[] {
  if (pub.status.kind === "over") return [];
  return SIDES.filter((side) => pub.pending.some((d) => d.side === side));
}

/** The decisions that are a play: the lead card, a play, and the extra play. Any other is a decision. */
const PLAYING: ReadonlySet<DecisionKind> = new Set<DecisionKind>(["chooseCard", "playCardAs", "extraPlay"]);

function cueFor(pub: Turn, side: Side): string {
  const decision = pub.pending.find((d) => d.side === side);
  const kind = decision?.kind;
  const name = SIDE_NAME[side];
  // An era's event has a side placing with no card in play to say so (#1106): the line says how much is left.
  if (pub.eraEvent !== undefined && decision?.kind === "placeInfluence" && "points" in decision.options) {
    const { points } = decision.options;
    return `Waiting for ${name} to place (${points} point${points === 1 ? "" : "s"} left)…`;
  }
  return kind !== undefined && PLAYING.has(kind) ? `${name} is playing…` : `Waiting for ${name} to decide…`;
}

/**
 * The thin banner's line while the viewer is not to move: the rival playing or deciding, or for a spectator whichever
 * side is to move, or both deciding. Null while the viewer is to move (its own question shows) or nobody is.
 */
export function waitingText(viewer: Viewer, pub: Turn): string | null {
  const toMove = sidesToMove(pub);
  if (toMove.length === 0) return null;
  if (viewer !== "spectator") return toMove.includes(viewer) ? null : cueFor(pub, toMove[0]!);
  return toMove.length > 1 ? "Both sides are deciding…" : cueFor(pub, toMove[0]!);
}

/** The thin banner's line while the viewer's own answer or resignation is on its way to the server and not yet taken (online). */
export const SENDING_TEXT = "Sending…";

export const DAY_MS = 86_400_000;

/**
 * How full a deadline ring is, in whole percent: 100 with the side's whole time left, falling to 0 at the deadline
 * and staying 0 past it. `days` is the match's deadline length (matchClock.ts).
 */
export function ringFill(at: number, days: number, now: number): number {
  const left = at - now;
  if (left <= 0) return 0;
  return Math.min(100, Math.ceil((left * 100) / (days * DAY_MS)));
}
