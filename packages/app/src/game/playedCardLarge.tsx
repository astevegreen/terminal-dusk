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
import type { CardPoints, CardRules, Label } from "../displayText.ts";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { CardFace } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import { chipsOf } from "./handCards.tsx";
import { usedFor } from "./movePlayer/cardBeat.ts";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import { askOpenCard } from "./openCard.ts";
import "./playedCardLarge.css";

type Look = {
  label: Label;
  points: CardPoints | undefined;
  affiliation: CardAffiliation;
  rules: CardRules | undefined;
  art: CardArt | undefined;
};

/** The card in play's tab's height and the space the map keeps at its left, in CSS px at 1x (playedCard.css). */
const TAB = { left: 8, height: 48 };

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
    if (tab === undefined && bottom === undefined) return;
    const x = tab === undefined ? bottom!.left + TAB.left + TAB.height : tab.left + tab.width / 2;
    const y = tab === undefined ? bottom!.top - TAB.height / 2 : tab.top + tab.height / 2;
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
  const chip = chipsOf([shown.card], look.label, look.points, look.affiliation)[0]!;
  const use = `${SIDE_NAME[shown.side]} played it ${usedFor(shown, chip.points)}`;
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
