// The hand strip along the bottom edge (L6, #486; #774; docs/design/screen-layout.md; Decision 6's bottom sheet in its
// folded form). Each card is a chip, and all of them share the strip's width, so a whole hand shows with no sideways
// scroll; after them come the Discard and Removed buttons, which open their piles' sheets (piles.tsx). Tapping a card,
// in the hand or in a sheet, lifts it above the strip, over the middle third of the screen, with its full text and,
// for a card in the hand, the waiting decision's choices for it. The lifted card drops back on a tap elsewhere, on
// Escape, on a second tap of its chip, or when it leaves the hand or its pile. Keyboard: the arrow keys (and Home and
// End) move along the cards and the two buttons, Enter lifts a card or opens a pile, Escape drops it. A card name in
// the log opens its card here too, with Close (openCard.ts, #775). Which card is lifted is local UI state; GameScreen
// stays hook-free.
import { memo, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { CardId } from "@terminal-dusk/engine";
import type { PileId } from "./drawerControl.ts";
import { CloseCardContext } from "./cardFace.tsx";
import { ChipFace, chipName } from "./handCards.tsx";
import type { Pile, StripChip } from "./handCards.tsx";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import { onOpenCardAsked } from "./openCard.ts";
import { announceOpen, onOtherOpen } from "./openOne.ts";
import { PileButton, PileSheet } from "./piles.tsx";

/** The item the keyboard moves to from item `index` of `count` on `key`, or null for a key the strip ignores. */
export function stripMove(key: string, index: number, count: number): number | null {
  if (count === 0) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return Math.min(index + 1, count - 1);
  if (key === "ArrowLeft" || key === "ArrowUp") return Math.max(index - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** The lifted card, if it is still among `chips`: a card that has been played or discarded drops by itself. */
export function liftedIn(chips: readonly StripChip[], lifted: CardId | null): CardId | null {
  return lifted !== null && chips.some((chip) => chip.card === lifted) ? lifted : null;
}

/** A lifted card, and where it was tapped: in the hand, in a pile's sheet, or as a card name in the log (#775). */
type Lifted = { card: CardId; from: "hand" | PileId | "log" };

/** Focuses the lifted card's first button, or the card itself when it offers none. */
function focusInto(card: HTMLElement | null | undefined): void {
  (card?.querySelector<HTMLElement>("button") ?? card)?.focus();
}

type HandStripProps = Readonly<{
  chips: readonly StripChip[];
  piles: readonly Pile[];
  counts: ReactNode;
  /** Sheets with no button of the strip (the rival's cards seen, #886: their eye is in the counts); not among the
   *  items the arrow keys move along. */
  sheets?: readonly Pile[] | undefined;
  end?: ReactNode;
  /** The Contingency decks' stacks (#888), at the strip's left end before the cards; not among the arrow keys' items. */
  stacks?: ReactNode;
  /** Draws a card tapped in a pile's sheet or named in the log, lifted: it has no choices. */
  renderPileCard: (chip: StripChip) => ReactNode;
  /** A card's chip, for a card named in the log (#775); left out, the log's card names open nothing here. */
  chipOf?: ((card: CardId) => StripChip) | undefined;
  children: readonly ReactNode[];
}>;

function HandStripInner({
  chips,
  piles,
  counts,
  sheets = [],
  end,
  stacks,
  renderPileCard,
  chipOf,
  children,
}: HandStripProps) {
  const [picked, setPicked] = useState<Lifted | null>(null);
  // For a beat while the other side sees the hand: the strip glows (#886).
  const glow = useContext(MoveBeat)?.seenHand === true;
  // The keyboard's place: a card's position in the hand, or a pile's button.
  const [place, setPlace] = useState<number | PileId>(0);
  const handCard = picked?.from === "hand" ? liftedIn(chips, picked.card) : null;
  const everyPile = [...piles, ...sheets];
  const fromPile = everyPile.find((pile) => pile.id === picked?.from);
  const fromLog = picked?.from === "log" ? chipOf?.(picked.card) : undefined;
  // A card lifted from a pile's sheet or from the log: drawn in one place, with Close only.
  const pileChip = fromPile?.chips.find((chip) => chip.card === picked?.card) ?? fromLog;
  // Where the keyboard goes when a card opened from the log closes (openCard.ts).
  const logBack = useRef<(() => void) | null>(null);
  const base = useId();
  // The chips, then the piles' buttons: what the arrow keys move along.
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pileCardRef = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const focusOnLift = useRef(false);
  const pileAt = (id: PileId): number => chips.length + piles.findIndex((pile) => pile.id === id);
  const items = chips.length + piles.length;
  // Cards leaving the hand keep the place on its last card; an empty hand puts it on the first pile.
  const at = typeof place === "number" ? Math.min(place, Math.max(chips.length - 1, 0)) : pileAt(place);
  const liftedAt = chips.findIndex((chip) => chip.card === handCard);
  // What is lifted, if anything still is: the effects below start again when it changes.
  let lifted: string | null = null;
  if (liftedAt >= 0) lifted = `hand ${liftedAt}`;
  else if (pileChip) lifted = `${fromPile?.id ?? "log"} ${pileChip.card}`;
  const liftedElement = (): HTMLDivElement | null | undefined =>
    liftedAt >= 0 ? cardRefs.current[liftedAt] : pileCardRef.current;
  /** Where the keyboard goes back to when the lifted card drops: its chip, or its pile's button. */
  const liftedFrom = liftedAt >= 0 || !fromPile || !piles.includes(fromPile) ? liftedAt : pileAt(fromPile.id);
  /** Puts the keyboard back where the lifted card came from: its chip, its pile's button, or the log. */
  const giveBack = (): void => {
    if (fromLog) logBack.current?.();
    else if (fromPile?.id === "rivalHand")
      strip.current?.ownerDocument.querySelector<HTMLElement>("[data-testid='seen-eye']")?.focus();
    else itemRefs.current[liftedFrom]?.focus();
  };

  // A lift moves the keyboard's place onto the card, so its buttons are the next thing Enter or Tab reaches.
  useEffect(() => {
    if (!focusOnLift.current || lifted === null) return;
    focusOnLift.current = false;
    focusInto(liftedElement());
  }, [lifted]);

  // While a card is lifted, Escape drops it (the keyboard's place goes back to where it was tapped), and a tap
  // anywhere but on the card or the strip's own items drops it too, as does a panel or a sheet opening by any means,
  // the keyboard too (openOne.ts, #503).
  useEffect(() => {
    if (lifted === null) return undefined;
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      setPicked(null);
      giveBack();
    };
    const onPointer = (event: PointerEvent): void => {
      const target = event.target as Node | null;
      if (target && (liftedElement()?.contains(target) || strip.current?.contains(target))) return;
      setPicked(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    const stopHearing = onOtherOpen(document, "card", () => setPicked(null));
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      stopHearing();
    };
  }, [lifted, liftedFrom]);

  // A card name in the log asks for its card (openCard.ts, #775): it opens here, and the keyboard moves onto it.
  useEffect(
    () =>
      onOpenCardAsked(document, (card, back) => {
        logBack.current = back;
        focusOnLift.current = true;
        setPicked({ card, from: "log" });
      }),
    [],
  );

  // A card that has left the hand or its pile is forgotten, so it does not lift again if it comes back.
  if (picked !== null && lifted === null) setPicked(null);

  /** The open card's Close (cardFace.tsx): drops it, and the keyboard goes back to where it was tapped. */
  const close = useCallback((): void => {
    setPicked(null);
    giveBack();
  }, [lifted, liftedFrom]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const next = stripMove(event.key, at, items);
    if (next === null) return;
    event.preventDefault();
    itemRefs.current[next]?.focus();
    setPlace(next < chips.length ? next : (piles[next - chips.length]?.id ?? 0));
  };

  return (
    <CloseCardContext.Provider value={close}>
      <section aria-label="Your hand" data-testid="hand" className="game-strip" data-seen={glow ? "true" : undefined}>
        {stacks}
        <div ref={strip} role="toolbar" aria-label="Your cards" className="strip-items" onKeyDown={onKeyDown}>
          <div className="strip-cards">
            {chips.map((chip, i) => (
              <button
                key={chip.card}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                className="strip-chip"
                data-side={chip.side}
                aria-label={chipName(chip)}
                aria-expanded={chip.card === handCard}
                aria-controls={`${base}-card-${i}`}
                tabIndex={i === at ? 0 : -1}
                onFocus={() => setPlace(i)}
                onClick={() => {
                  setPlace(i);
                  focusOnLift.current = chip.card !== handCard;
                  if (chip.card !== handCard) announceOpen(document, "card");
                  setPicked(chip.card === handCard ? null : { card: chip.card, from: "hand" });
                }}
              >
                <ChipFace chip={chip} />
              </button>
            ))}
          </div>
          {piles.map((pile, i) => (
            <PileButton
              key={pile.id}
              pile={pile}
              tabbable={at === chips.length + i}
              onFocus={() => setPlace(pile.id)}
              hold={(el) => {
                itemRefs.current[chips.length + i] = el;
              }}
            />
          ))}
        </div>
        {counts}
        {end}
        {chips.map((chip, i) => (
          <div
            key={chip.card}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            id={`${base}-card-${i}`}
            role="dialog"
            aria-label={chip.name}
            className="game-lifted"
            data-side={chip.side}
            tabIndex={-1}
            hidden={chip.card !== handCard}
          >
            {children[i]}
          </div>
        ))}
        {everyPile.map((pile) => (
          <PileSheet
            key={pile.id}
            pile={pile}
            onPick={(card) => {
              focusOnLift.current = true;
              setPicked({ card, from: pile.id });
            }}
          />
        ))}
        {pileChip && (
          <div
            ref={pileCardRef}
            role="dialog"
            aria-label={pileChip.name}
            className="game-lifted"
            data-side={pileChip.side}
            tabIndex={-1}
          >
            {renderPileCard(pileChip)}
          </div>
        )}
      </section>
    </CloseCardContext.Provider>
  );
}

/**
 * Takes one lifted card per chip as children, in the chips' order; `end` is drawn last on the strip, after the
 * counts, and is no part of what the arrow keys move along. Wrapped in `memo`, like GamePanels: the test walkers that
 * call function components directly (testMode/promptTree.ts, online/test/screenTree.ts) step over its hooks and walk
 * on into the lifted cards, reaching the choices on them.
 */
export const HandStrip = memo(HandStripInner);
