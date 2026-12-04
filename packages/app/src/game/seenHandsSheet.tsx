// The eye on the rival's hand count and the sheet it opens (#886): "Cards you saw in SAE's hand", with when each hand
// was shown. The hands come from the session's list (seenHands.ts), only the events this player received, and only
// those at or before the step on screen, so a step a move still holds back shows nothing early.
import { memo } from "react";
import type { Side } from "@terminal-dusk/engine";
import { SIDE_NAME, eraClock } from "../displayText.ts";
import type { CardPoints, Label } from "../displayText.ts";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { chipsOf } from "./handCards.tsx";
import type { Pile } from "./handCards.tsx";
import { usePanels } from "./panels.tsx";
import type { SeenHand } from "./seenHands.ts";
import "./seenHands.css";

/** When a hand was shown: "Era 1, turn 3", or "Era 1" when the turn is not known. */
export function seenWhen({ era, turn }: Pick<SeenHand, "era" | "turn">): string {
  return [era === null ? null : eraClock(era).short, turn === null ? null : `turn ${turn}`]
    .filter((part) => part !== null)
    .join(", ");
}

/** The rival's sheet from the hands shown to `viewer` up to step `upTo`, newest first; null when there are none. */
export function seenPile(
  seen: readonly SeenHand[],
  viewer: Side | "spectator",
  upTo: number,
  label: Label,
  points: CardPoints | undefined,
  affiliation: CardAffiliation,
): Pile | null {
  const hands = seen.filter((hand) => hand.side !== viewer && hand.seq <= upTo).reverse();
  const first = hands[0];
  if (first === undefined) return null;
  const parts = hands.map((hand, at) => ({
    key: `${hand.seq}:${at}`,
    title: seenWhen(hand) || "Earlier",
    chips: chipsOf(hand.cards, label, points, affiliation),
  }));
  return {
    id: "rivalHand",
    chips: parts.flatMap((part) => part.chips),
    parts,
    title: `Cards you saw in ${SIDE_NAME[first.side]}'s hand`,
  };
}

/** The eye beside the rival's hand count: opens the sheet of the cards seen. Memo-wrapped: it reads the panels. */
export const SeenEye = memo(function SeenEye({ pile }: Readonly<{ pile: Pile }>) {
  const { ids, shown, setOpener, togglePile } = usePanels();
  return (
    <button
      ref={(el) => setOpener("rivalHand", el)}
      type="button"
      className="strip-eye"
      data-testid="seen-eye"
      aria-label={pile.title}
      aria-expanded={shown === "rivalHand"}
      aria-controls={ids.rivalHand}
      onClick={() => togglePile("rivalHand")}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20">
        <path
          d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </button>
  );
});
