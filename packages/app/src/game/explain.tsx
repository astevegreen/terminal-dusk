// Tap to explain (docs/design/screen-layout.md, "Tap to explain"; owner, 24 Dec 2026): a button under a piece of the
// status strip that opens a few plain sentences on what the piece means (explainText.ts), in the same kind of panel as
// the tech race's. It lies under the piece rather than round it, so what the piece draws, and says to a screen reader,
// stays as it is. The word "closed" on the map opens Escalation's panel through openOne.ts.
import { memo, useEffect, useId, useRef, useState } from "react";
import { onAskedOpen } from "./openOne.ts";
import type { Explained } from "./openOne.ts";
import { useDismiss } from "./popoverDismiss.ts";
import "./explain.css";

const TITLE: Readonly<Record<Explained, string>> = {
  score: "Score track",
  escalation: "Escalation",
  credibility: "Credibility",
};

function ExplainInner({ what, lines }: Readonly<{ what: Explained; lines: readonly string[] }>) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  // Where the keyboard was when the panel opened: the button, or a region on the map whose "closed" was tapped.
  const from = useRef<Element | null>(null);
  const close = useRef<HTMLButtonElement | null>(null);
  const [asked, setAsked] = useState(false);
  const panelId = useId();
  const show = (byAsking: boolean): void => {
    from.current = document.activeElement;
    setAsked(byAsking);
    setOpen(true);
  };
  const back = (): void => {
    const target = from.current;
    if (target instanceof HTMLElement && target !== document.body && target.isConnected) target.focus();
    else button.current?.focus();
  };
  useDismiss(what, open, () => setOpen(false), back, wrap);
  useEffect(() => onAskedOpen(document, what, () => show(true)), [what]);
  // Opened from the map, far from the button: the keyboard goes to the panel, so a screen reader reads it out.
  useEffect(() => {
    if (open && asked) close.current?.focus();
  }, [open, asked]);
  const title = TITLE[what];
  return (
    <div ref={wrap} className="explain">
      <button
        ref={button}
        type="button"
        className="explain-button"
        aria-label={`What does ${title} mean?`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? setOpen(false) : show(false))}
      />
      {open && (
        <dialog open id={panelId} aria-label={title} className="explain-panel">
          <p className="explain-title">{title}</p>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <button
            ref={close}
            type="button"
            className="explain-close"
            onClick={() => {
              setOpen(false);
              back();
            }}
          >
            Close
          </button>
        </dialog>
      )}
    </div>
  );
}

/** Wrapped in `memo`, like TechTrack: the test walkers that call function components step over its hooks. */
export const Explain = memo(ExplainInner);
