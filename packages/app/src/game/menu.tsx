// The status strip's menu (#770): a button, and the block it opens, which holds Details and the page's own items
// (Back, New game, a replay's Close, Test mode's viewer switcher; docs/design/screen-layout.md), then the move speed
// (#885), in an app that has the setting.
import { memo } from "react";
import type { ReactNode } from "react";
import { SpeedControl } from "./movePlayer/SpeedControl.tsx";
import { usePanels } from "./panels.tsx";

function GameMenuInner({ children }: Readonly<{ children?: ReactNode }>) {
  const { ids, shown, setOpener, setPanel, toggleMenu, openDetails } = usePanels();
  const open = shown === "menu";
  return (
    <div className="game-menu">
      <button
        ref={(el) => setOpener("menu", el)}
        type="button"
        className="game-menu-button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={ids.menu}
        onClick={toggleMenu}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22">
          <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
      </button>
      <div ref={(el) => setPanel("menu", el)} id={ids.menu} className="game-menu-body" hidden={!open}>
        <button
          type="button"
          className="game-details-button"
          aria-expanded={shown === "details"}
          aria-controls={ids.details}
          onClick={openDetails}
        >
          Details
        </button>
        {children}
        <SpeedControl />
      </div>
    </div>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over its hooks and still reach the page's items. */
export const GameMenu = memo(GameMenuInner);
