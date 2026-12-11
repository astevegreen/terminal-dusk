// The Escalation crisis banner (#889, piece 6 of docs/proposals/visible-events.md): while the move player plays an
// `escalationCrisis` beat, a banner in the middle of the screen says who draws and what, and the move waits for a tap on
// it, held like a decision (MovePlayer.tsx does not start the beat's timer). The tap goes on to the next beat; Skip and
// Escape jump to the end as for any beat, so the banner has no key of its own to close on. At Instant and with reduced
// motion no beat plays, so no banner shows and the log keeps the line. Wrapped in `memo`, like BeatLine.
import { memo, useContext, useLayoutEffect, useRef } from "react";
import { SIDE_NAME } from "../../displayText.ts";
import { MoveBeat } from "./movePlaying.ts";
import "./crisisBanner.css";

function CrisisBannerInner() {
  const beat = useContext(MoveBeat);
  const button = useRef<HTMLButtonElement>(null);
  const crisis = beat?.events.find((event) => event.kind === "escalationCrisis");
  // The keyboard goes to the banner, as to a decision, so Enter or Space taps it. When the banner goes, the keyboard
  // goes back to where it was, as a closed scoring walk hands it on (MovePlayer.tsx gives it to the decision when the
  // move ends), not to the page. A layout effect, so the hand-back runs in the commit that takes the banner away, before
  // the focus keeper (focusKeeper.ts, #1041) would put the keyboard on another control.
  useLayoutEffect(() => {
    const el = button.current;
    if (crisis === undefined || el === null) return;
    const doc = el.ownerDocument;
    const before = doc.activeElement;
    el.focus({ preventScroll: true });
    return () => {
      const now = doc.activeElement;
      const lost = now === null || now === doc.body || now === el;
      if (lost && before instanceof HTMLElement && before !== doc.body && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, [crisis]);
  if (beat === null || crisis === undefined) return null;
  return (
    <div className="game-crisis">
      <button
        ref={button}
        type="button"
        className="game-crisis-banner"
        data-testid="crisis-banner"
        data-crisis-banner=""
        onClick={beat.next}
      >
        <strong className="game-crisis-title">Escalation crisis</strong>
        <span className="game-crisis-draw">{`${SIDE_NAME[crisis.side]} draws ${crisis.value}`}</span>
        <span className="game-crisis-hint">Tap to go on</span>
      </button>
    </div>
  );
}

export const CrisisBanner = memo(CrisisBannerInner);
