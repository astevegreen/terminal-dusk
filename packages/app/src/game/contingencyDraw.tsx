// The card a Contingency draw turns over (#888, step 4 of #883): on the beat of a `contingencyDrawn` the top card of its
// deck flies from its stack on the hand strip to the middle of the map area, turns over, shows its number large with what
// it decided where the next event says so ("4: the attempt succeeds"), holds, and lands on the deck's drawn pile (its
// stack). The whole flight is one CSS animation that starts when the card is drawn for the beat, and the card is drawn
// only while that beat plays: a replay's jump, Skip, Instant and reduced motion (the move player shows those at once)
// never draw it, so nothing moves for them (Decision 6). It takes no taps: a tap anywhere skips the move.
import { memo, useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { DECK_WORDS } from "./contingencyStacks.tsx";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import "./contingencyDraw.css";

/** Where the card starts and ends, as its stack's offset from the card's own place, set on it before it first shows. */
function useFlightFrom(deck: string | undefined, id: number | undefined, card: { current: HTMLElement | null }): void {
  useLayoutEffect(() => {
    const el = card.current;
    if (el === null || deck === undefined) return;
    const stack = el.ownerDocument.querySelector(`[data-testid="deck-${deck}"]`)?.getBoundingClientRect();
    const at = el.getBoundingClientRect();
    if (stack === undefined || at.width === 0) return;
    el.style.setProperty("--dx", `${stack.left + stack.width / 2 - (at.left + at.width / 2)}px`);
    el.style.setProperty("--dy", `${stack.top + stack.height / 2 - (at.top + at.height / 2)}px`);
    // Only a new draw: while the card flies its own rectangle moves.
  }, [deck, id, card]);
}

function ContingencyDrawInner() {
  const shown = useContext(MoveBeat)?.contingency;
  const draw = shown?.draw ?? null;
  const card = useRef<HTMLOutputElement | null>(null);
  useFlightFrom(draw?.deck, shown?.id, card);
  if (shown === undefined || shown === null || draw === null) return null;
  return (
    <output
      // One card for each beat, so two draws in a row each fly.
      key={shown.id}
      ref={card}
      className="deck-draw"
      data-testid="deck-draw"
      data-deck={draw.deck}
      style={{ "--draw-ms": `${shown.ms}ms` } as CSSProperties}
    >
      {/* One line: the deck, then why it is the World deck when the card named a side's (#923), so the card stays
          clear of the hand strip at 844x390. */}
      <span className="deck-draw-from">
        <span data-testid="deck-draw-deck">{DECK_WORDS[draw.deck]}</span>
        {draw.why !== null && (
          <>
            {", "}
            <span data-testid="deck-draw-why">{draw.why}</span>
          </>
        )}
      </span>
      <span className="deck-draw-number" data-testid="deck-draw-number">
        {draw.value}
      </span>
      {draw.decided !== null && (
        <span className="deck-draw-decided" data-testid="deck-draw-decided">
          {draw.decided}
        </span>
      )}
    </output>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers that call function components step over its hooks. */
export const ContingencyDraw = memo(ContingencyDrawInner);
