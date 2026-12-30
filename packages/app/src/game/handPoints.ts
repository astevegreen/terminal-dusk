// The points the cards in the viewer's own hand show (#914): what each would give if played for its points now, from
// the host's handPointsIn (the engine's sum, worked out from the frame), and why when that is not the printed value.
// The app only names the parts (pointsReason); it works out no rule itself (hard rules 1 and 2). Every other card
// shown (the piles, a replay's hands) keeps its printed points. The card in play shows the points being spent.
import { handPointsIn } from "@terminal-dusk/host";
import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { pointsReason } from "../displayText.ts";
import type { CardPoints, Label, PointsWhy } from "../displayText.ts";
import type { StripChip } from "./handCards.tsx";

/** The hand's points, and why a card's differ from printed; both left out when the game has no points for cards. */
export type HandPointsShown = { points: CardPoints | undefined; why: PointsWhy | undefined };

/** The points each card in the hand of `frame`'s viewer gives now, from its `printed` points, and why. */
export function handPointsOf(frame: Frame, printed: CardPoints | undefined, label: Label): HandPointsShown {
  if (printed === undefined) return { points: undefined, why: undefined };
  const now = handPointsIn(frame);
  const partsOf = (card: string) => {
    const ops = printed(card);
    return ops === undefined ? null : { ops, live: now(card, ops) };
  };
  return {
    points: (card) => {
      const p = partsOf(card);
      return p === null ? undefined : (p.live?.total ?? p.ops);
    },
    why: (card) => {
      const p = partsOf(card);
      return p?.live && p.live.parts.length > 0 ? pointsReason(p.ops, p.live.parts, label) : undefined;
    },
  };
}

/** The points `decision` still has to spend (a realignment attempt costs 1 each), or null when it spends none. */
function leftToSpend({ options }: Decision): number | null {
  if ("attempts" in options) return options.attempts;
  return "points" in options ? options.points : null;
}

/**
 * The chip of the card in play while `decision` waits: the points being spent, and what is printed on it when that
 * differs. While the order with a rival's event is asked nothing is spent yet, so it stays `chip`, whose points are
 * those the card would give now (handPointsOf).
 */
export function playedChipOf(
  decision: Decision | null,
  chip: StripChip | undefined,
  printedPoints: CardPoints | undefined,
): StripChip | undefined {
  const left = decision === null ? null : leftToSpend(decision);
  const printed = chip === undefined ? undefined : printedPoints?.(chip.card);
  if (chip === undefined || printed === undefined || left === null) return chip;
  const shown = { ...chip, points: left };
  delete shown.why;
  return left === printed ? shown : { ...shown, why: `${printed} printed on the card` };
}
