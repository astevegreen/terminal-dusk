// The card being played, large (#891, step 6 of #883; docs/proposals/visible-events.md, piece 2). On the beat of a
// `cardPlayed` (movePlayer/cardBeat.ts) the card shows face up, whole (cardFace.tsx), in the middle of the map area with
// who played it and how it is used ("SAE played it for its event", "for 3 points"), holds, then folds down into the
// card in play's tab at the map's bottom left (playedCard.tsx, #775). The whole show is one CSS animation that starts
// when the card is drawn for its beat, and the card is drawn only while that beat plays: Skip, Instant and reduced
// motion (the move player shows those at once) never draw it, so only the end state shows. A tap on it opens it whole,
// as a card named in the log opens (openCard.ts); the tap also skips the rest of the move, as any tap does.
import { memo, useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { SIDE_NAME } from "../displayText.ts";
import type { CardPoints, CardRules, Label, PointsWhy } from "../displayText.ts";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { CardFace } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import { chipsOf } from "./handCards.tsx";
import { cssLength } from "./map/uiScale.ts";
import { foldPoint, usedFor } from "./movePlayer/cardBeat.ts";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import { askOpenCard } from "./openCard.ts";
import "./playedCardLarge.css";

type Look = {
  label: Label;
  points: CardPoints | undefined;
  /** The viewer's own hand's points and why (#914): the face of their own card shows what the hand showed. */
  handPoints: CardPoints | undefined;
  handWhy: PointsWhy | undefined;
  affiliation: CardAffiliation;
  rules: CardRules | undefined;
  art: CardArt | undefined;
};

/**
 * Where the card folds to, as an offset from its own middle, set on it before it first shows: the card in play's tab
 * when one shows, or else the place the tab takes, at the left end of the bottom edge, just above it.
 */
function useFoldTo(id: number | undefined, card: { current: HTMLElement | null }): void {
  useLayoutEffect(() => {
    const el = card.current;
    if (el === null) return;
    const doc = el.ownerDocument;
    const at = el.getBoundingClientRect();
    if (at.width === 0) return;
    const tab = doc.querySelector(".game-played-tab")?.getBoundingClientRect();
    const bottom = doc.querySelector(".game-bottom")?.getBoundingClientRect();
    const to = foldPoint(tab, bottom, cssLength(el, "--ui-px") ?? 1);
    if (to === undefined) return;
    const { x, y } = to;
    el.style.setProperty("--fold-dx", `${x - (at.left + at.width / 2)}px`);
    el.style.setProperty("--fold-dy", `${y - (at.top + at.height / 2)}px`);
    // Only a new card: while it folds its own rectangle moves.
  }, [id, card]);
}

function PlayedCardLargeInner(look: Readonly<Look>) {
  const shown = useContext(MoveBeat)?.card ?? null;
  const box = useRef<HTMLDivElement | null>(null);
  useFoldTo(shown?.id, box);
  if (shown === null) return null;
  const chip = shown.own
    ? chipsOf([shown.card], look.label, look.handPoints, look.affiliation, look.handWhy)[0]!
    : chipsOf([shown.card], look.label, look.points, look.affiliation)[0]!;
  const use = `${SIDE_NAME[shown.side]} played it ${usedFor(shown)}`;
  return (
    <div
      // One card for each beat, so two cards in a row each show.
      key={shown.id}
      ref={box}
      className="game-card-shown"
      data-testid="card-shown"
      data-side={chip.side}
      data-by={shown.side}
      style={{ "--card-shown-ms": `${shown.ms}ms` } as CSSProperties}
    >
      <p className="card-shown-use" data-testid="card-shown-use">
        {use}
      </p>
      <div className="card-shown-face" data-side={chip.side}>
        <CardFace chip={chip} rules={look.rules} art={look.art} />
      </div>
      {/* Over the whole card, so a tap anywhere on it opens it whole: a sibling, as a button holds no controls. */}
      <button
        type="button"
        className="card-shown-open"
        data-testid="card-shown-open"
        aria-label={`${chip.name}, ${use}: open the card`}
        aria-haspopup="dialog"
        onClick={() => askOpenCard(document, shown.card, () => {})}
      />
    </div>
  );
}

/** Drawn inside the game screen's grid; nothing while no card is being played. Wrapped in `memo`, like ContingencyDraw:
 *  the test walkers that call function components step over its hooks. */
export const PlayedCardLarge = memo(PlayedCardLargeInner);
