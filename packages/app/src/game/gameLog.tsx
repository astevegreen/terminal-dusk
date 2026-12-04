// The game log (the log drawer's list; drawers.tsx). It arrives oldest first and is shown that way, top to bottom,
// with the newest line at the bottom (#877), where logScroll.ts keeps the box. Each card a
// line names is a button that opens the card, with the same face as the hand and the piles (#775): it asks the hand
// strip, which shows every open card (openCard.ts). A hidden draw names no card, so it has no button.
import { useRef } from "react";
import type { CardId } from "@terminal-dusk/engine";
import type { LogLine, LogPart } from "../eventPresentation.ts";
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

/** Its list can take the keyboard; the log drawer scrolls it. */
export function Log({ log }: Readonly<{ log: readonly LogLine[] }>) {
  const list = useRef<HTMLOListElement>(null);
  useStickToBottom(list, log.length);
  return (
    <Region id="log" title="Log" className="game-log" role="log">
      <ol ref={list} aria-label="Log entries" tabIndex={0}>
        {log.map((line, i) => (
          // A line is written once and lines only join the end, so its place is its key.
          <li key={i + 1}>{typeof line === "string" ? line : <LineParts parts={line.parts} />}</li>
        ))}
      </ol>
    </Region>
  );
}
