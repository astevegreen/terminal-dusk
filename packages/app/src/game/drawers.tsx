// The two drawers from the right (L9, #489; L10, #490; docs/design/screen-layout.md): the full log, top to bottom with the newest line at the bottom,
// opened by the Log button or the thin banner's newest line, and the Details panel (This game, Records, the
// Contingency decks, the abilities and how to read the map, #780), opened from the menu. On a large screen the log can be pinned
// open at the side: it then stays, and the map fits itself beside it (logDrawer.css). What is open or pinned is
// GamePanels' state (panels.tsx).
import { memo } from "react";
import type { ReactNode } from "react";
import { usePanels } from "./panels.tsx";
import type { LogLine } from "../eventPresentation.ts";
import { Log } from "./gameLog.tsx";
import { Region } from "./regions.tsx";
import "./logDrawer.css";

/** A panel's head: its title, Close, and anything after Close (the log's Pin). */
function PanelHead({
  title,
  onClose,
  children,
}: Readonly<{ title: string; onClose: () => void; children?: ReactNode }>) {
  return (
    <div className="game-drawer-head">
      <span className="game-drawer-title">{title}</span>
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
};

function DrawersInner({ log, details }: Readonly<DrawersProps>) {
  const { ids, shown, logOpen, large, pinnedLog, setPanel, closeBack, togglePin } = usePanels();
  return (
    <>
      <dialog
        ref={(el) => setPanel("log", el)}
        id={ids.log}
        open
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
      </dialog>
      <dialog
        ref={(el) => setPanel("details", el)}
        id={ids.details}
        open
        aria-label="Game details"
        className="game-drawer game-details"
        tabIndex={-1}
        hidden={shown !== "details"}
      >
        <PanelHead title="Details" onClose={() => closeBack("details")} />
        {/* The scrolling part, which the keyboard can reach, as the log's list can. */}
        <Region id="details-body" title="Details" className="game-details-body" scrolls>
          {details}
        </Region>
      </dialog>
    </>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over its hooks. */
export const Drawers = memo(DrawersInner);
