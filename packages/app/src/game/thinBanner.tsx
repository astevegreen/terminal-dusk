// The thin banner under the status strip (#770; docs/design/screen-layout.md): the waiting decision's question, a
// refused answer, and anything the page has to warn of. Between prompts it shows the newest log line, exactly as the
// log has it, so it can never show more than the log. The line is a button that opens the log, and it goes after 4
// seconds; it stays while it has the focus or while the log it opened is open, so there is always a control to give
// the focus back to. A new prompt replaces it at once. Decision (architect) on #770. Once the line has gone, the
// banner says whom the game waits on while the viewer is not to move ("SAE is playing…", #771), or the result. While an
// era's scoring walks, all of these wait for Continue (#785): only the page's warning and a refused answer show. While a
// move plays (#885), the event playing now shows in the newest line's place, with Skip (movePlayer/beatLine.tsx).
import { memo, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { lineText } from "../eventPresentation.ts";
import { refusalLine } from "../refusalText.ts";
import type { LogLine } from "../eventPresentation.ts";
import { realTimers } from "../online/timers.ts";
import type { Timers } from "../online/timers.ts";
import { Chevron } from "./icons.tsx";
import { BeatLine } from "./movePlayer/beatLine.tsx";
import { usePanels } from "./panels.tsx";
import { WithIntervene } from "./playedCard.tsx";
import type { Walking } from "./regions.tsx";
import "./thinBanner.css";

export const NEWEST_LINE_MS = 4000;

type NewestLineProps = {
  /** The newest log line, or undefined before anything has happened. */
  line: string | undefined;
  /** The log's length, which tells a new line from an old one that reads the same. */
  count: number;
  /** False while a prompt has the banner, or an era's scoring walks. */
  quiet: boolean;
  /** The clock; a test may give its own. */
  timers?: Timers;
  /** What the banner shows once the line has gone: a finished game's result. */
  children?: ReactNode;
};

function NewestLineInner({ line, count, quiet, timers = realTimers, children }: Readonly<NewestLineProps>) {
  const { ids, logOpen, logVia, setOpener, toggleLog } = usePanels();
  const [focused, setFocused] = useState(false);
  // The log's length when the line's time ran out. A prompt or a scoring walk forgets it, so the line shows again after.
  const [gone, setGone] = useState<number | null>(null);
  if (!quiet && gone !== null) setGone(null);
  const showing = quiet && line !== undefined && gone !== count;
  // A button taken off the screen fires no blur.
  if (!showing && focused) setFocused(false);
  const held = focused || (logOpen && logVia === "bannerLine");
  useEffect(() => {
    if (!showing || held) return;
    const handle = timers.setTimer(() => setGone(count), NEWEST_LINE_MS);
    return () => timers.clearTimer(handle);
  }, [showing, held, count, timers]);
  if (!showing) return quiet ? children : null;
  return (
    <button
      ref={(el) => setOpener("bannerLine", el)}
      type="button"
      className="game-ticker"
      data-testid="ticker"
      aria-expanded={logOpen}
      aria-controls={ids.log}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={() => toggleLog("bannerLine")}
    >
      <span className="game-ticker-face">
        <span className="game-ticker-mark" aria-hidden="true">
          <Chevron direction="right" size={14} />
        </span>
        <span className="game-ticker-line">{line}</span>
      </span>
    </button>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over its hooks. */
export const NewestLine = memo(NewestLineInner);

type ThinBannerProps = {
  log: readonly LogLine[];
  /** The waiting decision's question, or null when this screen has none to answer. */
  question: ReactNode;
  /** What the player still owes before the turn's end (credibilityWarning.ts); null or left out, nothing. */
  owed?: string | null;
  refusal?: string | null | undefined;
  /** The page's own warning, such as the AI's refused answer. */
  alert?: ReactNode;
  /** A finished game's result, or null while it goes on. */
  result: string | null;
  /** Whom the game waits on while the viewer is not to move (turnCues.ts, #771); null or left out, nothing. */
  waiting?: string | null;
  /** True while an era's scoring walks: the newest line, the result and `waiting` show after it, as the question does
   *  (ScoringHold draws the screen with no decision). */
  walking?: Walking;
};

function after(result: string | null, waiting: string | null): ReactNode {
  if (result !== null) return <p className="game-result">{result}</p>;
  return waiting === null ? null : (
    <p className="game-waiting" data-testid="waiting">
      {waiting}
    </p>
  );
}

export function ThinBanner({
  log,
  question,
  owed = null,
  refusal,
  alert,
  result,
  waiting = null,
  walking = false,
}: Readonly<ThinBannerProps>) {
  // Its words only: the line is itself the button that opens the log, where its card names open the cards (#775).
  const newest = log.at(-1);
  return (
    <section aria-label="Prompt" data-testid="prompt" className="game-prompt">
      {alert}
      {question}
      {/* Gone once "Intervene" is tapped: it has done its work, and the map has its full height for the country's tap. */}
      {owed !== null && (
        <WithIntervene>
          {(intervene) =>
            intervene.on ? null : (
              <p className="game-owed" data-testid="credibility-warning">
                {owed}
              </p>
            )
          }
        </WithIntervene>
      )}
      {typeof refusal === "string" && <output role="alert">{refusalLine(refusal)}</output>}
      {/* While a move plays, the event playing now and Skip take the newest line's place (#885). */}
      <BeatLine>
        <NewestLine
          line={newest === undefined ? undefined : lineText(newest)}
          count={log.length}
          quiet={question === null && !walking}
        >
          {after(result, waiting)}
        </NewestLine>
      </BeatLine>
    </section>
  );
}
