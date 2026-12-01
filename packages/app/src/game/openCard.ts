// A card name in the log opens the card (#775). The log is drawn without hooks (regions.tsx) and far from the hand
// strip, which shows every open card (the hand's, the piles' and now the log's) with one face. So the log's button
// asks on the document, and the hand strip hears it. Asking says a card opened (openOne.ts), so an open drawer and
// the card in play make way first. Kept apart from React and the DOM, so it is tested with a plain EventTarget, like
// openOne.ts. Decision (architect) on #775.
import type { CardId } from "@terminal-dusk/engine";
import { announceOpen } from "./openOne.ts";

const ASKED = "td:open-card";

/** A request to open `card`; `back` puts the keyboard back where the request came from when the card closes. */
class OpenCardEvent extends Event {
  readonly card: CardId;
  readonly back: () => void;
  constructor(card: CardId, back: () => void) {
    super(ASKED);
    this.card = card;
    this.back = back;
  }
}

/** Asks on `doc` for `card` to open; `back` is called when it closes, to put the keyboard back. */
export function askOpenCard(doc: EventTarget, card: CardId, back: () => void): void {
  announceOpen(doc, "card");
  doc.dispatchEvent(new OpenCardEvent(card, back));
}

/** Calls `open` for each card asked for on `doc`. Returns the function that stops listening. */
export function onOpenCardAsked(doc: EventTarget, open: (card: CardId, back: () => void) => void): () => void {
  const listener = (event: Event): void => {
    if (event instanceof OpenCardEvent) open(event.card, event.back);
  };
  doc.addEventListener(ASKED, listener);
  return () => doc.removeEventListener(ASKED, listener);
}
