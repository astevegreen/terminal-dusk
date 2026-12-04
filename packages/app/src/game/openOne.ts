// One thing open at a time (principle 5, docs/design/screen-layout.md; #503), by keyboard as well as by touch. The
// menu and the drawers (panels.tsx) and the hand strip's lifted card (handStrip.tsx) keep their own state, and a tap
// outside closes each through its own `pointerdown` listener, but a key press fires none. So whichever opens says so
// on the document, and the other, while it is open, closes on hearing it. Kept apart from React and the DOM, so it
// is tested with a plain EventTarget. Decision (architect) on #503. A country's details box on the map (#772) joins
// them as a third kind: it closes when a panel or a card opens, and they close when it opens. The card in play (#775)
// is a fourth: it folds to its tab when another opens, and the others close when it opens again.

/** What opens: the menu or a drawer, a lifted card, a country's details box on the map, or the card in play opening
 *  again from its tab (#775), or the card that asks, opened whole from the decision card (#776), or the tech race's panel (#882). */
export type Opener = "panel" | "card" | "country" | "played" | "asking" | "tech" | "decks";

const OPENED = "td:open";

/** An "opened" signal, carrying which kind opened. */
class OpenedEvent extends Event {
  readonly who: Opener;
  constructor(who: Opener) {
    super(OPENED);
    this.who = who;
  }
}

/** Says on `doc` that `who` has just opened. */
export function announceOpen(doc: EventTarget, who: Opener): void {
  doc.dispatchEvent(new OpenedEvent(who));
}

/** While open, `who` calls `close` when the other kind opens. Returns the function that stops listening. */
export function onOtherOpen(doc: EventTarget, who: Opener, close: () => void): () => void {
  const listener = (event: Event): void => {
    if (event instanceof OpenedEvent && event.who !== who) close();
  };
  doc.addEventListener(OPENED, listener);
  return () => doc.removeEventListener(OPENED, listener);
}
