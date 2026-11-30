// The Log button at the right end of the hand strip, before Mute (#770; docs/design/screen-layout.md): it opens and
// closes the log drawer (drawers.tsx).
import { memo } from "react";
import { usePanels } from "./panels.tsx";

function LogButtonInner() {
  const { ids, logOpen, setOpener, toggleLog } = usePanels();
  return (
    <button
      ref={(el) => setOpener("logButton", el)}
      type="button"
      className="game-log-button"
      aria-label="Log"
      aria-expanded={logOpen}
      aria-controls={ids.log}
      onClick={() => toggleLog("logButton")}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22">
        <path
          d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </button>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over its hooks. */
export const LogButton = memo(LogButtonInner);
