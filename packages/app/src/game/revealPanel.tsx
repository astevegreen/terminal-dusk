// A hand shown to the viewer (#886; docs/design/screen-layout.md, 3 Dec 2026, item 2; docs/proposals/visible-events.md,
// piece 4). When a card shows the rival's hand, the move player holds the move at that event (movePlayer/moveQueue.ts,
// `holds`) and this panel opens in the middle of the map: the cards face up in a row, each opening whole when tapped
// (cardFace.tsx, #775). It stays until Close or Escape (an open card closes first), then the move goes on. It shows
// only the cards the event named. Local UI state, so GameScreen stays hook-free; memo-wrapped like ScoringPanels.
import { memo, useContext, useEffect, useRef, useState } from "react";
import type { CardId } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../displayText.ts";
import type { CardPoints, CardRules, Label } from "../displayText.ts";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { CardFace } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import { ChipFace, chipName, chipsOf } from "./handCards.tsx";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import type { Reveal } from "./movePlayer/movePlaying.ts";
import { dismissable } from "./drawerControl.ts";
import { announceOpen } from "./openOne.ts";
import { usePanels } from "./panels.tsx";
import { popoverOpen } from "./popoverDismiss.ts";
import "./revealPanel.css";

type Look = {
  label: Label;
  points: CardPoints | undefined;
  affiliation: CardAffiliation;
  rules: CardRules | undefined;
  art: CardArt | undefined;
};

function RevealBody({ reveal, look }: Readonly<{ reveal: Reveal; look: Look }>) {
  const [open, setOpen] = useState<CardId | null>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const { shown, pinnedLog } = usePanels();
  // What is open over the panel (the menu, the log drawer, a pile's sheet), read when the key is pressed.
  const over = useRef(false);
  over.current = dismissable(shown, pinnedLog) !== null;
  const chips = chipsOf(reveal.cards, look.label, look.points, look.affiliation);
  const openChip = chips.find((chip) => chip.card === open);
  // The chip the keyboard goes back to when its card closes.
  const back = useRef<CardId | null>(null);

  // One thing open at a time: the panel closes a sheet or the menu, and takes the keyboard.
  useEffect(() => {
    announceOpen(document, "panel");
    panel.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (open !== null) {
      panel.current?.querySelector<HTMLElement>(".card-close")?.focus();
    } else if (back.current !== null) {
      const card = back.current;
      back.current = null;
      [...(panel.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])]
        .find((el) => el.dataset["card"] === card)
        ?.focus();
    }
  }, [open]);

  const closeCard = (): void => {
    back.current = open;
    setOpen(null);
  };
  // Escape closes the open card, then the panel, but only when nothing is open over it: a menu, a drawer, a sheet, a
  // small panel opened from the screen (popoverDismiss.ts) or a lifted card gets the key first. Capture phase, so it is taken before the screen's other Escape listeners.
  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  onKey.current = (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (over.current || popoverOpen() || document.querySelector(".game-lifted:not([hidden])") !== null) return;
    event.preventDefault();
    event.stopPropagation();
    if (open === null) reveal.close();
    else closeCard();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent): void => onKey.current(event);
    document.addEventListener("keydown", listen, true);
    return () => document.removeEventListener("keydown", listen, true);
  }, []);

  const who = SIDE_NAME[reveal.side];
  const title = `${who}'s hand, shown to you`;
  return (
    <dialog ref={panel} open className="game-reveal" data-testid="reveal-panel" aria-label={title} tabIndex={-1}>
      <div className="reveal-head">
        <h2 className="reveal-title">{title}</h2>
        <button type="button" className="reveal-close" data-testid="reveal-close" onClick={reveal.close}>
          Close
        </button>
      </div>
      {openChip === undefined ? (
        <ul className="reveal-cards">
          {chips.map((chip) => (
            <li key={chip.card}>
              <button
                type="button"
                className="reveal-card"
                data-card={chip.card}
                data-side={chip.side}
                aria-label={chipName(chip)}
                onClick={() => setOpen(chip.card)}
              >
                <ChipFace chip={chip} />
              </button>
            </li>
          ))}
          {chips.length === 0 && <li className="reveal-empty">{`${who} has no cards.`}</li>}
        </ul>
      ) : (
        <div className="reveal-open" data-side={openChip.side}>
          <CardFace chip={openChip} rules={look.rules} art={look.art}>
            <div className="card-close-row">
              <button type="button" className="card-close" onClick={closeCard}>
                Close card
              </button>
            </div>
          </CardFace>
        </div>
      )}
    </dialog>
  );
}

function RevealPanelInner(look: Readonly<Look>) {
  const reveal = useContext(MoveBeat)?.reveal ?? null;
  if (reveal === null) return null;
  return <RevealBody key={reveal.key} reveal={reveal} look={look} />;
}

/** The panel, drawn inside the game screen's grid; nothing when no hand is being shown. */
export const RevealPanel = memo(RevealPanelInner);
