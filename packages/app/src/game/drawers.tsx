// The two drawers from the right (L9, #489; L10, #490; docs/design/screen-layout.md): the full log, newest first,
// opened by the Log button or the thin banner's newest line, and the Details panel (the rival's hand size, the cards
// in play, the discard pile and the Contingency decks), opened from the menu. On a large screen the log can be pinned
// open at the side: it then stays, and the map fits itself beside it (logDrawer.css). What is open or pinned is
// GamePanels' state (panels.tsx).
import { memo } from "react";
import type { ReactNode } from "react";
import { usePanels } from "./panels.tsx";
import type { LogLine } from "../eventPresentation.ts";
import { Log } from "./gameLog.tsx";
import "./logDrawer.css";

/** A panel's head: its title, the era and a note if it has them, Close, and anything after Close (the log's Pin). */
function PanelHead({
  title,
  onClose,
  children,
  era,
  note,
}: Readonly<{
  title: string;
  onClose: () => void;
  children?: ReactNode;
  era?: ReactNode;
  note?: string | undefined;
}>) {
  return (
    <div className="game-drawer-head">
      <span className="game-drawer-title">{title}</span>
      {era}
      {note !== undefined && <span className="game-drawer-note">{note}</span>}
      <button type="button" onClick={onClose}>
        Close
      </button>
      {children}
    </div>
  );
}

type DrawersProps = {
  /** Log lines, oldest first. */
  log: readonly LogLine[];
  /** What the Details panel holds. */
  details: ReactNode;
  /** The era's line in the Details panel's head, after its title (#674). */
  detailsEra?: ReactNode;
  /** A short line in the Details panel's head, after the era. */
  detailsNote?: string | undefined;
};

function DrawersInner({ log, details, detailsEra, detailsNote }: Readonly<DrawersProps>) {
  const { ids, shown, logOpen, large, pinnedLog, setPanel, closeBack, togglePin } = usePanels();
  return (
    <>
      <div
        ref={(el) => setPanel("log", el)}
        id={ids.log}
        role="dialog"
        aria-label="Game log"
        className="game-drawer"
        data-pinned={pinnedLog}
        tabIndex={-1}
        hidden={!logOpen}
      >
        <PanelHead title="Log" onClose={() => closeBack("log")}>
          {/* After Close, so the keyboard meets Close first; only a large screen has the room to pin it. Unpinned,
              it stays open as an ordinary drawer until it is closed. */}
          <button
            type="button"
            className="game-drawer-pin"
            aria-pressed={pinnedLog}
            hidden={!large}
            onClick={togglePin}
          >
            {pinnedLog ? "Unpin" : "Pin"}
          </button>
        </PanelHead>
        <Log log={log} />
      </div>
      <div
        ref={(el) => setPanel("details", el)}
        id={ids.details}
        role="dialog"
        aria-label="Game details"
        className="game-drawer game-details"
        tabIndex={-1}
        hidden={shown !== "details"}
      >
        <PanelHead title="Details" era={detailsEra} note={detailsNote} onClose={() => closeBack("details")} />
        {/* The scrolling part, which the keyboard can reach, as the log's list can. */}
        <div className="game-details-body" role="group" aria-label="Details" tabIndex={0}>
          {details}
        </div>
      </div>
    </>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over its hooks. */
export const Drawers = memo(DrawersInner);
