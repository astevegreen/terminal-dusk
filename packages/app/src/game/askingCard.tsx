// The card that asks, on the decision card (#776; docs/design/screen-layout.md, note 3 and the Decision card row): a
// button with the card's name and side colour that opens the card whole (cardFace.tsx, #775) over the decision card,
// with Close, so the player can read what is being asked before answering. Opening it closes nothing else; Escape or
// Close shuts it and the keyboard goes back to the button. The open state is local, so it is memo-wrapped like the
// card in play: the hook-free test walkers step over it. The decision card is drawn only for the side that decides,
// so only that side has this button.
import { memo, useEffect, useRef, useState } from "react";
import type { CardRules } from "../displayText.ts";
import { CardFace } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import type { StripChip } from "./handCards.tsx";
import { announceOpen, onOtherOpen } from "./openOne.ts";
import "./decisionCard.css";

function AskingCardInner({
  chip,
  rules,
  art,
}: Readonly<{ chip: StripChip; rules: CardRules | undefined; art: CardArt | undefined }>) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) (face.current?.querySelector<HTMLElement>("button") ?? face.current)?.focus();
    else if (wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const stopHearing = onOtherOpen(document, "asking", () => setOpen(false));
    return () => {
      document.removeEventListener("keydown", onKey);
      stopHearing();
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="asking-card"
        data-side={chip.side}
        aria-label={`${chip.name}, the card that asks: open it`}
        aria-expanded={open}
        onClick={() => {
          announceOpen(document, "asking");
          setOpen(true);
        }}
      >
        {chip.name}
      </button>
      {open && (
        <div
          ref={face}
          role="dialog"
          aria-label={chip.name}
          className="game-asking"
          data-side={chip.side}
          data-testid="asking-card"
          tabIndex={-1}
        >
          <CardFace chip={chip} rules={rules} art={art}>
            <div className="card-close-row">
              <button type="button" className="card-close" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          </CardFace>
        </div>
      )}
    </>
  );
}

/** Memo-wrapped: the test walkers step over it. */
export const AskingCard = memo(AskingCardInner);
