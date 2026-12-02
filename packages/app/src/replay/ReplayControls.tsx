// A replay's step controls (#780), at the bottom edge before the hand strip, in the hand's place: First, Back, Play or Pause,
// Forward, Last and "Move k of N". Each is at least 44 px. They only ask for a step; ReplayScreen holds the step and
// whether it is playing. A live watched game uses them too (LiveWatch).
import "./replayScreen.css";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** "Move k of N", counting from 1: `index` is the step's place from 0. */
export const moveText = (index: number, count: number): string => `Move ${index + 1} of ${count}`;

export function ReplayControls({
  index,
  count,
  playing,
  onGo,
  onPlay,
  moveLabel,
}: Readonly<{
  index: number;
  count: number;
  playing: boolean;
  /** Asks for a step; the screen pauses play when it is one the player chose. */
  onGo: (index: number) => void;
  onPlay: (playing: boolean) => void;
  /** Replaces "Move k of N" where the steps are not the moves, as in a live watched game (#780). */
  moveLabel?: string;
}>) {
  const first = index === 0;
  const last = index === count - 1;
  return (
    <nav aria-label="Replay controls" className="replay-controls">
      <button type="button" style={TAP} disabled={first} onClick={() => onGo(0)}>
        First
      </button>
      <button type="button" style={TAP} disabled={first} onClick={() => onGo(index - 1)}>
        Back
      </button>
      <button type="button" style={TAP} disabled={last} onClick={() => onPlay(!playing)}>
        {playing ? "Pause" : "Play"}
      </button>
      <button type="button" style={TAP} disabled={last} onClick={() => onGo(index + 1)}>
        Forward
      </button>
      <button type="button" style={TAP} disabled={last} onClick={() => onGo(count - 1)}>
        Last
      </button>
      <span className="replay-move">{moveLabel ?? moveText(index, count)}</span>
    </nav>
  );
}
