// What the hand strip shows (L6, #486; #774; docs/design/screen-layout.md), drawn from the frame and display data
// only: each card in the hand as a small chip (its points, its name and its side's colour), the Discard and Removed
// piles' cards (each opens whole as a card face, cardFace.tsx, #775), and the counts beside the strip (the rival's
// hand size and the deck). The rival's cards are never shown, only their number. No
// hooks here: the strip itself (handStrip.tsx) holds which card is lifted.
import { SIDES } from "@terminal-dusk/engine";
import type { CardId, PublicState, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { Fragment } from "react";
import type { ReactNode } from "react";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { SIDE_NAME } from "../displayText.ts";
import type { CardPoints, Label } from "../displayText.ts";
import type { PileId } from "./drawerControl.ts";

/** A pile the strip opens: the Discard or the Removed pile, with its cards newest first. */
export type Pile = {
  id: PileId;
  chips: readonly StripChip[];
  /** Given (both hands in a replay, #780): the sheet lists `chips` under these titles, in this order. */
  parts?: readonly { key: string; title: string; chips: readonly StripChip[] }[];
  /** Given: the button's count in place of the number of chips ("4 · 5"). */
  count?: string;
  /** Given: the sheet's title in place of the pile's name and count. */
  title?: string;
};

/** One card in the strip: what its chip shows. A card whose side is unknown shows as neutral. */
export type StripChip = { card: CardId; name: string; points: number | undefined; side: Side | "neutral" };

export function chipsOf(
  hand: readonly CardId[],
  label: Label,
  points: CardPoints | undefined,
  affiliation: CardAffiliation,
): StripChip[] {
  return hand.map((card) => ({
    card,
    name: label(card),
    points: points?.(card),
    side: affiliation(card) ?? "neutral",
  }));
}

/** The Discard pile, then the Removed pile (the cards removed from the game), each newest first. */
export function pilesOf(
  pub: Pick<PublicState, "discard" | "removed">,
  label: Label,
  points: CardPoints | undefined,
  affiliation: CardAffiliation,
): Pile[] {
  return (["discard", "removed"] as const).map((id) => ({
    id,
    chips: chipsOf([...pub[id]].reverse(), label, points, affiliation),
  }));
}

/** Both hands of a replay step as one sheet (#780): LIO's cards, then SAE's, each under its side's name. */
export function handsPileOf(
  hands: Readonly<Record<Side, readonly CardId[]>>,
  label: Label,
  points: CardPoints | undefined,
  affiliation: CardAffiliation,
): Pile {
  const parts = SIDES.map((side) => ({
    key: side,
    title: `${SIDE_NAME[side]} hand (${hands[side].length})`,
    chips: chipsOf(hands[side], label, points, affiliation),
  }));
  return {
    id: "hands",
    chips: parts.flatMap((part) => part.chips),
    parts,
    count: SIDES.map((side) => hands[side].length).join(" · "),
  };
}

const sideWord = (side: StripChip["side"]): string => (side === "neutral" ? "neutral" : SIDE_NAME[side]);
const pointsWord = (points: number): string => `${points} point${points === 1 ? "" : "s"}`;

/** A chip's name for a screen reader: "Test card 1, 2 points, LIO card". Never just the card's name, which is the
 *  opening pick's button text on the lifted card. */
export const chipName = ({ name, points, side }: StripChip): string =>
  [name, ...(points === undefined ? [] : [pointsWord(points)]), `${sideWord(side)} card`].join(", ");

/**
 * What a chip shows: its points and its name, cut short with "…" by the strip's style when it must be. Each word of
 * the name is a unit of its own, so a line breaks only between words; a word wider than the chip ends with "…"
 * instead of breaking in the middle (#778; handStrip.css).
 */
export function ChipFace({ chip }: Readonly<{ chip: StripChip }>) {
  const words = chip.name.split(" ");
  return (
    <>
      {chip.points !== undefined && <span className="strip-chip-points">{chip.points}</span>}
      <span className="strip-chip-name">
        {words.map((word, i) => (
          <Fragment key={`${word}@${i}`}>
            {i > 0 && " "}
            <span className="strip-chip-word">{word}</span>
          </Fragment>
        ))}
      </span>
    </>
  );
}

/** The counts beside the strip: the rival's hand size (both sides' for a spectator) and the deck. */
export function StripCounts({ frame, eye }: Readonly<{ frame: Frame; eye?: ReactNode }>) {
  const { counts } = frame.view;
  const hands =
    frame.viewer === "spectator"
      ? SIDES.map((side) => ({ side, text: `${SIDE_NAME[side]} ${counts.hands[side]}` }))
      : SIDES.filter((side) => side !== frame.viewer).map((side) => ({
          side,
          text: `Rival ${counts.hands[side]}`,
        }));
  return (
    <p className="strip-counts" data-testid="strip-counts">
      {hands.map(({ side, text }) => (
        <span key={side} data-side={side}>
          {text}
          {frame.viewer === "spectator" ? null : eye}
        </span>
      ))}
      <span>{`Deck ${counts.deck}`}</span>
    </p>
  );
}
