// Each side's emblem at its end of the status strip, and the online deadline ring around it (#771;
// docs/design/screen-layout.md, note 5). An emblem is an abstract mark in its side's colour, never a portrait, a real
// flag or a logo: lit while its side is to move, dimmed otherwise (statusStrip.css). The ring empties as the side's
// deadline nears; an app timer redraws it once a second from the clock's reading (matchClock.ts), never the engine.
import type { Side } from "@terminal-dusk/engine";
import { memo, useEffect, useState } from "react";
import type { RingDeadline } from "../online/matchClock.ts";
import { realTimers } from "../online/timers.ts";
import type { Timers } from "../online/timers.ts";
import { ringFill } from "./turnCues.ts";
import "./sideEmblem.css";

export const RING_REDRAW_MS = 1000;

/** The mark inside each side's disc: LIO's a rising chevron, SAE's a ring of six points. Plain shapes, no symbol. */
export const MARK: Record<Side, string> = {
  lio: "M9 19 L16 11 L23 19 L20 21 L16 16.5 L12 21 Z",
  sae: "M16 8.5 L22.5 12.25 L22.5 19.75 L16 23.5 L9.5 19.75 L9.5 12.25 Z M16 12 L12.9 13.8 L12.9 18.2 L16 20 L19.1 18.2 L19.1 13.8 Z",
};

/** One side's emblem: a disc in its colour with its mark. Read aloud by its chip, so hidden here. */
export function SideEmblem({ side, lit }: Readonly<{ side: Side; lit: boolean }>) {
  return (
    <svg
      className="side-emblem"
      data-side={side}
      data-lit={lit ? "true" : "false"}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="side-emblem-disc" cx="16" cy="16" r="15" />
      <path className="side-emblem-mark" d={MARK[side]} fillRule="evenodd" />
    </svg>
  );
}

type RingProps = {
  deadline: RingDeadline;
  /** The time now in milliseconds; a test gives a fixed clock. */
  now?: () => number;
  /** The timer that redraws the ring; a test may give its own. */
  timers?: Timers;
};

function DeadlineRingInner({ deadline, now = Date.now, timers = realTimers }: Readonly<RingProps>) {
  // Each tick redraws the ring from the clock, even when the clock reads the same as last time.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const handle = timers.setTimer(() => setTick((t) => t + 1), RING_REDRAW_MS);
    return () => timers.clearTimer(handle);
  }, [tick, timers]);
  const fill = ringFill(deadline.at, deadline.days, now());
  return (
    <svg className="side-ring" data-fill={fill} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle className="side-ring-track" cx="20" cy="20" r="18" />
      {/* An empty ring draws no fill at all: a round cap on a zero-length dash would still leave a dot. */}
      {fill > 0 && (
        <circle
          className="side-ring-fill"
          cx="20"
          cy="20"
          r="18"
          pathLength={100}
          strokeDasharray={`${fill} 100`}
          transform="rotate(-90 20 20)"
        />
      )}
    </svg>
  );
}

/** Wrapped in `memo`, like NewestLine: the test walkers step over its hooks. */
export const DeadlineRing = memo(DeadlineRingInner);
