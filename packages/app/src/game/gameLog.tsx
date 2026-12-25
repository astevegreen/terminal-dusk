// The game log (the log drawer's list; drawers.tsx). It arrives oldest first and is shown that way, top to bottom,
// with the newest line at the bottom (#877), where logScroll.ts keeps the box. Each card a
// line names is a button that opens the card, with the same face as the hand and the piles (#775): it asks the hand
// strip, which shows every open card (openCard.ts). A hidden draw names no card, so it has no button.
import { memo, useContext, useRef } from "react";
import type { CardId, CountryId, Side } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../displayText.ts";
import type { LogLine, LogPart } from "../eventPresentation.ts";
import { LogOutline } from "./movePlayer/movePlaying.ts";
import { askOpenCard } from "./openCard.ts";
import { useStickToBottom } from "./logScroll.ts";
import { Region } from "./regions.tsx";
import "./gameLog.css";

/**
 * Where the keyboard goes when the card opened from `button` closes: back to it while the log still shows it (pinned
 * at the side), or else to the Log button, since opening the card closed the log drawer (one thing open at a time).
 */
function backTo(button: HTMLButtonElement): () => void {
  return () => {
    const shown = button.isConnected && button.closest("[hidden]") === null;
    (shown ? button : document.querySelector<HTMLElement>(".game-log-button"))?.focus();
  };
}

function LogCard({ card, name }: Readonly<{ card: CardId; name: string }>) {
  return (
    <button
      type="button"
      className="log-card"
      aria-label={`${name}: open the card`}
      aria-haspopup="dialog"
      onClick={(event) => askOpenCard(document, card, backTo(event.currentTarget))}
    >
      {name}
    </button>
  );
}

/** A log line's words, with a button for each card it names. */
function LineParts({ parts }: Readonly<{ parts: readonly LogPart[] }>) {
  return parts.map((part, i) =>
    // The parts never change order: a line is written once.
    typeof part === "string" ? part : <LogCard key={`${i} ${part.card}`} card={part.card} name={part.name} />,
  );
}

/**
 * The button after a line that touched countries (#892): it outlines them on the map, and again clears them. Only where
 * a move player wraps the screen (its context); the outline stays when the log closes, so a phone shows the map.
 */
const OutlineButton = memo(function OutlineButton({
  line,
  countries,
}: Readonly<{ line: number; countries: readonly CountryId[] }>) {
  const outline = useContext(LogOutline);
  if (outline === null) return null;
  const on = outline.line === line;
  return (
    <button
      type="button"
      className="log-outline"
      aria-label="Outline this line's countries on the map"
      aria-pressed={on}
      onClick={() => outline.toggle(line, countries)}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="8" cy="8" r="1.8" fill="currentColor" />
      </svg>
    </button>
  );
});

/** A group's head: the words drawn above its first line, and the side whose move it is, if it is one side's. */
type Head = { side?: Side; text: string };

/**
 * One side's run of lines, a move's, under its head (#892); a line that names no side joins the run before it. A card
 * played starts a group of its own, headed by its side and its name ("SAE: Marshall Plan", #891), even after a line of
 * the same side's. An era's event (#1106) starts a group under its own name and no side's.
 */
export function groupHeads(log: readonly LogLine[]): (Head | null)[] {
  let side: Side | undefined;
  return log.map((line) => {
    if (typeof line !== "string" && line.heading !== undefined) {
      side = undefined;
      return { text: line.heading };
    }
    const now = typeof line === "string" ? undefined : line.side;
    const played = typeof line === "string" ? undefined : line.played;
    if (now === undefined || (now === side && played === undefined)) return null;
    side = now;
    return { side: now, text: played === undefined ? SIDE_NAME[now] : `${SIDE_NAME[now]}: ${played}` };
  });
}

/** Its list can take the keyboard; the log drawer scrolls it. */
export function Log({ log }: Readonly<{ log: readonly LogLine[] }>) {
  const list = useRef<HTMLOListElement>(null);
  useStickToBottom(list, log.length);
  const heads = groupHeads(log);
  return (
    <Region id="log" title="Log" className="game-log" role="log">
      <ol ref={list} aria-label="Log entries" tabIndex={0}>
        {log.map((line, i) => (
          // A line is written once and lines only join the end, so its place is its key.
          // A move's first line carries its head as an attribute that the style draws above it (gameLog.css), so the
          // list keeps one item for each line, numbered as before.
          <li key={i + 1} data-head={heads[i]?.text} data-side={heads[i]?.side}>
            {typeof line === "string" ? line : <LineParts parts={line.parts} />}
            {typeof line !== "string" && line.countries !== undefined && (
              <OutlineButton line={i + 1} countries={line.countries} />
            )}
          </li>
        ))}
      </ol>
    </Region>
  );
}
