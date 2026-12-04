// The three Contingency decks on the hand strip (#888, step 4 of #883; docs/proposals/visible-events.md, piece 5): LIO's,
// SAE's and the World deck, each a small stack at the strip's left end with its cards left. Tapping one opens a small
// list of the cards left and the cards drawn since the last shuffle (the frame's public `contingency`, which holds
// neither the order nor the seed). While a move plays, the counts are those of the beat (movePlayer/contingencyDraw.ts):
// a draw drops its stack's count as its card turns over (contingencyDraw.tsx), and a reshuffle shows on its stack. The
// list closes on Escape (unless something before it took the key), on a tap outside it and when anything else on the
// screen opens (openOne.ts).
import { DECKS } from "@terminal-dusk/engine";
import type { ContingencyDeck, DeckId, PublicState } from "@terminal-dusk/engine";
import { memo, useContext, useEffect, useId, useRef, useState } from "react";
import { drawnPile } from "./movePlayer/contingencyDraw.ts";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import { announceOpen, onOtherOpen } from "./openOne.ts";
import "./contingencyStacks.css";

/** A deck's short name on its stack. */
export const STACK_NAME: Readonly<Record<DeckId, string>> = { lio: "LIO", sae: "SAE", world: "World" };
/** A deck's name in words. */
export const DECK_WORDS: Readonly<Record<DeckId, string>> = {
  lio: "LIO Contingency deck",
  sae: "SAE Contingency deck",
  world: "World deck",
};

const cardsText = (count: number): string => `${count} card${count === 1 ? "" : "s"}`;
const list = (numbers: readonly number[]): string => (numbers.length === 0 ? "none" : numbers.join(", "));

/** Open while `open`: closes on Escape that nothing took first (the keyboard goes back to the stack), on a tap outside
 *  and when anything else on the screen opens. */
function useDismiss(open: boolean, close: () => void, back: () => void, wrap: { current: HTMLElement | null }): void {
  useEffect(() => {
    if (!open) return;
    announceOpen(document, "decks");
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      close();
      back();
    };
    const onTap = (event: Event): void => {
      if (!(event.target instanceof Node) || wrap.current?.contains(event.target)) return;
      close();
    };
    const stopHearing = onOtherOpen(document, "decks", close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onTap);
    return () => {
      stopHearing();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onTap);
    };
  }, [open]);
}

function DeckList({
  id,
  deck,
  panelId,
  close,
}: Readonly<{ id: DeckId; deck: ContingencyDeck; panelId: string; close: () => void }>) {
  return (
    <dialog open id={panelId} aria-label={DECK_WORDS[id]} className="deck-sheet" data-testid="deck-list">
      <p className="deck-sheet-title">{DECK_WORDS[id]}</p>
      <p data-testid="deck-left">{`${cardsText(deck.left.length)} left: ${list(deck.left)}`}</p>
      <p data-testid="deck-drawn">{`Drawn since the last shuffle: ${list(drawnPile(deck))}`}</p>
      <button type="button" className="deck-close" onClick={close}>
        Close
      </button>
    </dialog>
  );
}

function ContingencyStacksInner({ pub }: Readonly<{ pub: PublicState }>) {
  const beat = useContext(MoveBeat)?.contingency ?? null;
  const decks = beat?.decks ?? pub.contingency;
  const [open, setOpen] = useState<DeckId | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const buttons = useRef<Partial<Record<DeckId, HTMLButtonElement | null>>>({});
  const panelId = useId();
  // The deck open now, for the keyboard's way back: the list may switch from one stack to another while open.
  const openNow = useRef(open);
  openNow.current = open;
  useDismiss(
    open !== null,
    () => setOpen(null),
    () => {
      if (openNow.current !== null) buttons.current[openNow.current]?.focus();
    },
    wrap,
  );
  return (
    <div ref={wrap} className="strip-decks" role="group" aria-label="Contingency decks">
      {DECKS.map((id) => {
        const deck = decks[id];
        return (
          <button
            key={id}
            ref={(el) => {
              buttons.current[id] = el;
            }}
            type="button"
            className="strip-deck"
            data-deck={id}
            data-testid={`deck-${id}`}
            aria-label={`${DECK_WORDS[id]}, ${cardsText(deck.left.length)} left. Tap for the cards.`}
            aria-expanded={open === id}
            aria-controls={panelId}
            onClick={() => setOpen(open === id ? null : id)}
          >
            <span className="strip-deck-name">{STACK_NAME[id]}</span>
            <span className="strip-deck-count" data-testid={`deck-count-${id}`}>
              {deck.left.length}
            </span>
            {beat?.reshuffled === id && (
              <span className="strip-deck-shuffle" data-testid="deck-shuffle" aria-hidden="true" />
            )}
          </button>
        );
      })}
      {open !== null && <DeckList id={open} deck={decks[open]} panelId={panelId} close={() => setOpen(null)} />}
      {beat?.reshuffled != null && (
        <span className="sr-only">{`${DECK_WORDS[beat.reshuffled]} was shuffled back together.`}</span>
      )}
    </div>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers that call function components step over its hooks. */
export const ContingencyStacks = memo(ContingencyStacksInner);
