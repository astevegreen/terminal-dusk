// The whole card, as it opens anywhere on the game screen (#775; notes 1, 2 and 4 and principle 9 of
// docs/design/screen-layout.md): from the hand, from the Discard or Removed pile, and while it is in play. One
// component, so every place shows the same face: its picture on the left (a placeholder in its side's colour until
// the picture exists), then its points, name and side, its full rules text, and under the text `children`, the
// buttons that answer the waiting decision about it, or Close when none waits. The face is as tall as its text needs,
// up to the room between the status strip and the hand strip, and never scrolls inside: a longer text gets a wider
// card and smaller type (cardFace.css, by `data-length`). The face has no hooks, so the hook-free test walkers reach
// its buttons. A card with a short player text (#917) shows it in place of the rules text, which stays one tap away
// behind a native "Full rules" control (#918): the same everywhere a face appears. Its era, badges and history note
// show too (#1106).
import type { CardId } from "@terminal-dusk/engine";
import { firstDeckCardDetails } from "@terminal-dusk/host/card-details";
import type { CardDetails } from "@terminal-dusk/host/card-details";
import { createContext, memo, useContext } from "react";
import type { ReactNode } from "react";
import { firstDeckCardPlayerText } from "@terminal-dusk/host/first-deck";
import { SIDE_NAME } from "../displayText.ts";
import type { CardPlayerText, CardRules } from "../displayText.ts";
import { ChipPoints } from "./handCards.tsx";
import type { StripChip } from "./handCards.tsx";
import "./cardFace.css";

/** A card's picture, as a URL the page can load, or undefined while the card has none yet. Display data only. */
export type CardArt = (card: CardId) => string | undefined;

/** How long a card's text is, which picks its face's width and type size: every era's longest text fits whole. */
export type TextLength = "short" | "long" | "longest";

/** The text lengths, in characters, past which a face grows wider and its type smaller. */
const LONG_TEXT = 320;
const LONGEST_TEXT = 760;

export function textLength(text: string | undefined): TextLength {
  const n = text?.length ?? 0;
  if (n > LONGEST_TEXT) return "longest";
  return n > LONG_TEXT ? "long" : "short";
}

const sideWord = (side: StripChip["side"]): string => (side === "neutral" ? "neutral" : SIDE_NAME[side]);

/** The picture area: the card's picture when its file exists, otherwise a placeholder in its side's colour. */
function CardPicture({ chip, art }: Readonly<{ chip: StripChip; art: CardArt | undefined }>) {
  const src = art?.(chip.card);
  return src === undefined ? (
    <div className="card-picture card-picture-none" data-side={chip.side} aria-hidden="true" />
  ) : (
    <img className="card-picture" data-side={chip.side} src={src} alt="" />
  );
}

/** The card's era and badges, in words: beside its name, or under it when they don't fit (#1106). */
function FaceAbout({ about }: Readonly<{ about: CardDetails }>) {
  return (
    <div className="card-about">
      <span className="card-era">{about.era}</span>
      {about.badges.length > 0 && (
        <ul className="card-badges" aria-label="Badges">
          {about.badges.map((badge) => (
            <li key={badge}>{badge}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The face's first line: the card's points, name and side, then its era and badges when the game knows them. */
function FaceHead({ chip, about }: Readonly<{ chip: StripChip; about: CardDetails | undefined }>) {
  const head = (
    <p className="lifted-head">
      <ChipPoints chip={chip} />
      <span className="hand-card-name">{chip.name}</span>
      <span className="lifted-side">{`${sideWord(chip.side)} card`}</span>
    </p>
  );
  if (about === undefined) return head;
  return (
    <div className="card-head">
      {head}
      <FaceAbout about={about} />
    </div>
  );
}

/**
 * The face's text (#918): the card's player text, or its rules text in full when it has none, and under it one row of
 * disclosures (#1106): its history note, and its exact rules text behind a player text. They share a name, so one is
 * open at a time. The row belongs to `card`: another card on the same face starts with both closed.
 */
function FaceText({
  card,
  rules,
  player,
  history,
}: Readonly<{ card: string; rules: string | undefined; player: string | undefined; history: string | undefined }>) {
  const name = `card-more-${card}`;
  return (
    <>
      {player === undefined ? (
        rules !== undefined && <p className="hand-card-rules">{rules}</p>
      ) : (
        <p className="card-player-text">{player}</p>
      )}
      {(history !== undefined || player !== undefined) && (
        <div key={card} className="card-more">
          {history !== undefined && (
            <details name={name} className="card-history">
              <summary>History</summary>
              <p className="card-history-text">{history}</p>
            </details>
          )}
          {player !== undefined && (
            <details name={name} className="card-rules-full">
              <summary>Full rules</summary>
              <p className="hand-card-rules">{rules}</p>
            </details>
          )}
        </div>
      )}
    </>
  );
}

/**
 * A card's whole face: its picture, its points, name and side, its era and badges (#1106), why its points now are not the printed ones (#914),
 * its player text with its exact rules text one tap away, or its rules text in full, when the game has it (#918), and
 * `children` under the text, the buttons for this card (none, or Close, when no decision waits on it). The player
 * text comes from the first deck unless `playerText` says otherwise; it shows only beside a rules text. The era,
 * badges and history note come from the first deck too, unless `about` says otherwise.
 */
export function CardFace({
  chip,
  rules,
  playerText = firstDeckCardPlayerText,
  about = firstDeckCardDetails,
  art,
  children,
}: Readonly<{
  chip: StripChip;
  rules: CardRules | undefined;
  playerText?: CardPlayerText;
  about?: (card: CardId) => CardDetails | undefined;
  art?: CardArt | undefined;
  children?: ReactNode;
}>) {
  const text = rules?.(chip.card);
  const player = text === undefined ? undefined : playerText(chip.card);
  const details = about(chip.card);
  return (
    <div
      className="card-face"
      data-length={textLength(player ?? text)}
      {...(player === undefined ? {} : { "data-rules-length": textLength(text) })}
    >
      <CardPicture chip={chip} art={art} />
      <div className="card-body">
        <FaceHead chip={chip} about={details} />
        {chip.why !== undefined && (
          <p className="card-points-why" data-testid="points-why">{`Points now ${chip.points}: ${chip.why}`}</p>
        )}
        <FaceText card={chip.card} rules={text} player={player} history={details?.history} />
        {children}
      </div>
    </div>
  );
}

/** What closes the card that is open: the hand strip gives it (handStrip.tsx). */
export const CloseCardContext = createContext<() => void>(() => {});

/**
 * The one button a card opened outside a decision carries (owner, 29 Nov: the card only, with Close). Memo-wrapped,
 * as it reads the strip's context: the hook-free test walkers step over it.
 */
export const CloseCard = memo(function CloseCard() {
  const close = useContext(CloseCardContext);
  return (
    <div className="card-close-row">
      <button type="button" className="card-close" onClick={close}>
        Close
      </button>
    </div>
  );
});
