// The Discard and Removed piles on the hand strip (#774; docs/design/screen-layout.md): each pile's button, with its
// count, and the sheet that lists its cards, newest first. Both are public, so the frame shows them to every viewer.
// Which sheet is open is GamePanels' state (panels.tsx), so a sheet closes like every other panel: on Escape, on a
// tap outside it, when something else opens and when a new decision waits. A tap on a card in a sheet hands it back to
// the strip, which opens it as it opens a card of the hand (handStrip.tsx).
import type { CardId } from "@terminal-dusk/engine";
import { ChipFace, chipName } from "./handCards.tsx";
import type { Pile, StripChip } from "./handCards.tsx";
import { announceOpen } from "./openOne.ts";
import { usePanels } from "./panels.tsx";
import "./piles.css";

const cards = (count: number): string => `${count} card${count === 1 ? "" : "s"}`;

const WORDS = {
  discard: {
    button: "Discard",
    name: "Discard pile",
    empty: "The Discard pile is empty.",
    icon: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
  },
  hands: {
    button: "Hands",
    name: "Both hands",
    empty: "Both hands are empty.",
    icon: "M5 18V9l2-1v-3l3 1 3-1v3l2 1v9zM8 12h6",
  },
  rivalHand: {
    button: "Seen",
    name: "Cards you saw in the rival's hand",
    empty: "You have seen no cards in the rival's hand.",
    icon: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z",
  },
  removed: {
    button: "Removed",
    name: "Removed from the game",
    empty: "The Removed pile is empty.",
    icon: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M6.5 6.5l11 11",
  },
} as const;

/**
 * A pile's button on the strip: an icon and the count on a phone, with the pile's word too on a large screen. One of
 * the things the arrow keys move along, so the strip says whether it takes Tab and hears when it takes the focus.
 */
export function PileButton({
  pile,
  tabbable,
  onFocus,
  hold,
}: Readonly<{ pile: Pile; tabbable: boolean; onFocus: () => void; hold: (el: HTMLButtonElement | null) => void }>) {
  const { ids, shown, setOpener, togglePile } = usePanels();
  const words = WORDS[pile.id];
  return (
    <button
      ref={(el) => {
        setOpener(pile.id, el);
        hold(el);
      }}
      type="button"
      className="strip-pile"
      data-pile={pile.id}
      aria-label={`${words.name}, ${cards(pile.chips.length)}`}
      aria-expanded={shown === pile.id}
      aria-controls={ids[pile.id]}
      tabIndex={tabbable ? 0 : -1}
      onFocus={onFocus}
      onClick={() => togglePile(pile.id)}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20">
        <path d={words.icon} stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
      <span className="strip-pile-word">{words.button}</span>
      <span className="strip-pile-count">{pile.count ?? pile.chips.length}</span>
    </button>
  );
}

/** One list of a sheet's cards, under its title when the sheet has several (both hands, #780). */
function CardList({
  title,
  chips,
  onPick,
}: Readonly<{ title: string | null; chips: readonly StripChip[]; onPick: (card: CardId) => void }>) {
  return (
    <section aria-label={title ?? undefined} className="pile-sheet-part">
      {title !== null && <h2 className="pile-sheet-part-title">{title}</h2>}
      <ul className="pile-sheet-cards">
        {chips.map((chip: StripChip) => (
          <li key={chip.card}>
            <button
              type="button"
              className="pile-card"
              data-side={chip.side}
              aria-label={chipName(chip)}
              onClick={() => {
                // Closes the sheet, which first hands the keyboard to its button, then the card opens.
                announceOpen(document, "card");
                onPick(chip.card);
              }}
            >
              <ChipFace chip={chip} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A pile's sheet, above the strip: its title and Close, then its cards. Its cards are drawn only while it shows. */
export function PileSheet({ pile, onPick }: Readonly<{ pile: Pile; onPick: (card: CardId) => void }>) {
  const { ids, shown, setPanel, closeBack } = usePanels();
  const open = shown === pile.id;
  const words = WORDS[pile.id];
  return (
    <dialog
      ref={(el) => setPanel(pile.id, el)}
      id={ids[pile.id]}
      open
      aria-label={pile.title ?? words.name}
      className="game-pile-sheet"
      data-pile={pile.id}
      tabIndex={-1}
      hidden={!open}
    >
      {open && (
        <>
          <div className="pile-sheet-head">
            <span className="pile-sheet-title">{pile.title ?? `${words.name} (${pile.chips.length})`}</span>
            {pile.chips.length > 1 && pile.parts === undefined && (
              <span className="pile-sheet-order">Newest first</span>
            )}
            <button type="button" onClick={() => closeBack(pile.id)}>
              Close
            </button>
          </div>
          {pile.chips.length === 0 ? (
            <p className="pile-sheet-empty">{words.empty}</p>
          ) : (
            <div className="pile-sheet-body">
              {(pile.parts ?? [{ title: null, chips: pile.chips }]).map(({ title, chips }) => (
                <CardList
                  key={`${title ?? "all"}@${chips[0]?.card ?? ""}`}
                  title={title}
                  chips={chips}
                  onPick={onPick}
                />
              ))}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
