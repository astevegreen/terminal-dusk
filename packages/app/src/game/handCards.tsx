// What the hand strip shows (L6, #486; #774; docs/design/screen-layout.md), drawn from the frame and display data
// only: each card in the hand as a small chip (its points, its name and its side's colour), the Discard and Removed
// piles' cards (each opens whole as a card face, cardFace.tsx, #775), and the counts beside the strip (the rival's
// hand size and the deck). The rival's cards are never shown, only their number. No
// hooks here: the strip itself (handStrip.tsx) holds which card is lifted.
import { SIDES } from "@terminal-dusk/engine";
import type { CardId, PublicState, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardDetails } from "@terminal-dusk/host/card-details";
import type { CardBadge } from "@terminal-dusk/host/card-details";
import { Fragment } from "react";
import type { ReactNode } from "react";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { SIDE_NAME } from "../displayText.ts";
import type { CardPoints, Label, PointsWhy } from "../displayText.ts";
import type { PileId } from "./drawerControl.ts";
import { EscalationMark, OnceMark } from "./icons.tsx";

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

/**
 * One card in the strip: what its chip shows. A card whose side is unknown shows as neutral. `why`, given only for a
 * card in the viewer's hand whose points now are not its printed ones (#914), says what changed them.
 */
export type StripChip = {
  card: CardId;
  name: string;
  points: number | undefined;
  side: Side | "neutral";
  why?: string;
};

/** The chips for `hand`; with `why` (the viewer's own hand, #914), each card whose points changed says why. */
export function chipsOf(
  hand: readonly CardId[],
  label: Label,
  points: CardPoints | undefined,
  affiliation: CardAffiliation,
  why?: PointsWhy,
): StripChip[] {
  return hand.map((card) => {
    const reason = why?.(card);
    return {
      card,
      name: label(card),
      points: points?.(card),
      side: affiliation(card) ?? "neutral",
      ...(reason === undefined ? {} : { why: reason }),
    };
  });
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

/** "3 points", with why they are not the printed value when they aren't: "3 points (2, +1 Unified command)" (#914). */
const pointsSaid = (points: number, why: string | undefined): string =>
  why === undefined ? pointsWord(points) : `${pointsWord(points)} (${why})`;

/** The badges a chip marks (#1106), in the order shown: the Escalation warning, then once-only. */
const MARKS: readonly { badge: CardBadge; said: string; Icon: typeof OnceMark }[] = [
  { badge: "Escalation up", said: "raises Escalation", Icon: EscalationMark },
  { badge: "Once only", said: "once only", Icon: OnceMark },
];
const marksOf = (card: CardId) => {
  const badges = firstDeckCardDetails(card)?.badges ?? [];
  return MARKS.filter((mark) => badges.includes(mark.badge));
};

/** A chip's name for a screen reader: "Test card 1, 2 points, LIO card", with why its points changed (#914). Never
 *  just the card's name, which is the lead card's button text on the lifted card. */
export const chipName = ({ card, name, points, side, why }: StripChip): string =>
  [
    name,
    ...(points === undefined ? [] : [pointsSaid(points, why)]),
    `${sideWord(side)} card`,
    ...marksOf(card).map((mark) => mark.said),
  ].join(", ");

/**
 * A card's points on its chip or face: the number, marked (an underline, handStrip.css) with why as its tooltip when
 * the points now are not the printed ones (#914).
 */
export function ChipPoints({ chip }: Readonly<{ chip: StripChip }>) {
  if (chip.points === undefined) return null;
  return chip.why === undefined ? (
    <span className="strip-chip-points">{chip.points}</span>
  ) : (
    <span className="strip-chip-points" data-changed="true" title={`${chip.points}: ${chip.why}`}>
      {chip.points}
    </span>
  );
}

/**
 * What a chip shows: its points, its marks (#1106) and its name, cut short with "…" by the strip's style when it must be. Each word of
 * the name is a unit of its own, so a line breaks only between words; a word wider than the chip ends with "…"
 * instead of breaking in the middle (#778; handStrip.css).
 */
export function ChipFace({ chip }: Readonly<{ chip: StripChip }>) {
  const words = chip.name.split(" ");
  const marks = marksOf(chip.card);
  return (
    <>
      {marks.length === 0 ? (
        <ChipPoints chip={chip} />
      ) : (
        <span className="strip-chip-top">
          <ChipPoints chip={chip} />
          {marks.map(({ badge, Icon }) => (
            <Icon key={badge} />
          ))}
        </span>
      )}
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
