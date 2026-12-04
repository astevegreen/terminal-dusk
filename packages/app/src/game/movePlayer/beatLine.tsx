// The thin banner while a move plays (#885; docs/design/screen-layout.md, "The move player"): the event playing now, in
// its own log line (the banner never shows more than the log, #770), with Skip beside it. Between moves the banner shows
// what it showed before (`children`: the newest log line, whom the game waits on, or the result).
import { memo, useContext } from "react";
import type { ReactNode } from "react";
import { lineText } from "../../eventPresentation.ts";
import { MoveBeat } from "./movePlaying.ts";
import "./beatLine.css";

function BeatLineInner({ children }: Readonly<{ children?: ReactNode }>) {
  const beat = useContext(MoveBeat);
  if (beat === null) return children;
  return (
    <div className="game-beat" data-testid="move-beat">
      {beat.points !== null && (
        <p className="game-beat-line game-beat-points" data-testid="beat-points">
          <span className="game-beat-text">{beat.points}</span>
        </p>
      )}
      <p className="game-beat-line" data-testid="beat-line">
        <span className="game-beat-text">{lineText(beat.line)}</span>
      </p>
      <button
        type="button"
        className="game-beat-skip"
        data-testid="move-skip"
        aria-label="Skip to the end of the move"
        onClick={beat.skip}
      >
        <span className="game-beat-skip-face">Skip</span>
      </button>
    </div>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over its hooks into `children`. */
export const BeatLine = memo(BeatLineInner);
