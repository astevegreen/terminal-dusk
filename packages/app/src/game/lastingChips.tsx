// The lasting changes' chips and the move's recap (#892; lastingChips.css): on a phone the
// chips in one row of their own under the thin banner and the summary in the strip under the map tools; on a large screen
// the summary over the top right of the map and the chips in its bottom left, where they lie over no country (#1038). A
// chip is a card's name, or a lasting marker's (#920): tapping it opens the card. Those that don't fit the one row are
// behind its "+N more" (chipRow.tsx, #1106).
// Its pulse and fade run from the beat playing now (lastingChips.ts); with Skip, Instant or reduced motion no beat
// plays and the chips only follow the frame. The summary, a recap of the rival's move, stays until it is tapped away
// or the rival moves again, and "Show again" plays the move again (MoveSummary, movePlaying.ts).
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { memo, useContext, useState } from "react";
import type { Label } from "../displayText.ts";
import { keepOrder } from "./chipFit.ts";
import { ChipRow } from "./chipRow.tsx";
import { chipsOf } from "./lastingChips.ts";
import { MoveBeat, MoveSummary } from "./movePlayer/movePlaying.ts";
import "./lastingChips.css";
import "./notesRow.css";

/** One number for each beat, so a card that fires twice in a row pulses twice (the chip is drawn again). */
const beatIds = new WeakMap<object, number>();
let beatCount = 0;
function beatId(events: object): number {
  let id = beatIds.get(events);
  if (id === undefined) {
    beatCount += 1;
    id = beatCount;
    beatIds.set(events, id);
  }
  return id;
}

/**
 * The lasting markers the move's beats set so far, kept for as long as the same frame stays on screen (the way
 * useBeatEvent's `held` is): the frame before the move does not list them, so a later beat (a spend) would drop their
 * chips until the move ends.
 */
function useSetMarkers(frame: Frame, beat: GameEvent | undefined): readonly string[] {
  const pub = frame.view.public;
  const [seen, setSeen] = useState<{ pub: typeof pub; labels: readonly string[] }>({ pub, labels: [] });
  const labels = seen.pub === pub ? seen.labels : [];
  const setting = beat?.kind === "marker" && beat.lasting === true ? beat.label : undefined;
  if (setting !== undefined && !labels.includes(setting)) setSeen({ pub, labels: [...labels, setting] });
  else if (seen.pub !== pub) setSeen({ pub, labels });
  return labels;
}

type NotesProps = {
  frame: Frame;
  label: Label;
  /** The decision behind a held frame, which itself has none (ScoringHold): the list closes for it, as the drawers do. */
  panelsFor?: string | null | undefined;
};

function Chips({ frame, label, panelsFor = null }: Readonly<NotesProps>) {
  const move = useContext(MoveBeat);
  const beat = move?.events[0];
  const held = useSetMarkers(frame, beat);
  const chips = chipsOf(frame.view.public, beat, undefined, held);
  const id = move === null ? 0 : beatId(move.events);
  if (chips.length === 0) return null;
  return (
    <ChipRow
      chips={chips}
      order={keepOrder(chips, frame.view.public)}
      beatId={id}
      label={label}
      waitingId={frame.decision?.id ?? panelsFor}
    />
  );
}

/** The recap: a tap on its lines closes it, and "Show again" plays the move again. */
function Summary() {
  const summary = useContext(MoveSummary);
  if (summary === null) return null;
  const { lines, close, replay } = summary;
  return (
    <div className="move-summary">
      <button
        type="button"
        className="move-recap"
        data-testid="move-summary"
        aria-label={`${lines.join(" ")} Tap to close`}
        onClick={close}
      >
        {lines.map((line, i) => (
          // The lines never change places: a new move brings a new list.
          <span key={`${i} ${line}`}>{i === 0 ? line : ` ${line}`}</span>
        ))}
      </button>
      {replay !== null && (
        <button type="button" className="move-again" aria-label="Show the move again" onClick={replay}>
          Show again
        </button>
      )}
    </div>
  );
}

/**
 * The summary and the chips are siblings that the map's zoom watches (notesWatch.ts): on a phone in the
 * strip under the map tools and the "chips" row, on a large screen over the map's top right and bottom left corners
 * (lastingChips.css).
 */
function MoveNotesInner({ frame, label, panelsFor }: Readonly<NotesProps>) {
  return (
    <>
      <div className="move-notes">
        <Summary />
      </div>
      <div className="lasting-dock">
        <Chips frame={frame} label={label} panelsFor={panelsFor} />
      </div>
    </>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over the hooks of what is inside. */
export const MoveNotes = memo(MoveNotesInner);
