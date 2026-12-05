// The lasting changes' chips and the move's summary line, over the top right of the map under the status strip (#892;
// lastingChips.css). A chip is a card's name, or a lasting marker's (#920): tapping it opens the card (openCard.ts).
// Its pulse and fade run from the beat playing now (lastingChips.ts); with Skip, Instant or reduced motion no beat
// plays and the chips only follow the frame. The summary stays until the player acts, and tapping it shows the move
// again (MoveSummary, movePlaying.ts).
import type { Frame } from "@terminal-dusk/host";
import { memo, useContext } from "react";
import { markerName } from "../displayText.ts";
import type { Label } from "../displayText.ts";
import { askOpenCard } from "./openCard.ts";
import { chipsOf } from "./lastingChips.ts";
import type { Chip } from "./lastingChips.ts";
import { MoveBeat, MoveSummary } from "./movePlayer/movePlaying.ts";
import "./lastingChips.css";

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

function Chips({ frame, label }: Readonly<{ frame: Frame; label: Label }>) {
  const move = useContext(MoveBeat);
  const chips = chipsOf(frame.view.public, move?.events[0]);
  const id = move === null ? 0 : beatId(move.events);
  if (chips.length === 0) return null;
  return (
    <ul className="lasting-chips" aria-label="Lasting changes" data-testid="lasting-chips">
      {chips.map((chip) => {
        const key = chip.marker === undefined ? chip.card : `marker ${chip.marker}`;
        return (
          <li key={chip.beat === null ? key : `${key} ${id}`}>
            <ChipButton chip={chip} label={label} />
          </li>
        );
      })}
    </ul>
  );
}

/** A chip's face and what it says: a card's name, or a lasting marker's name and the card that set it (#920). */
function ChipButton({ chip, label }: Readonly<{ chip: Chip; label: Label }>) {
  const { card, marker, beat } = chip;
  const name = marker === undefined ? label(card ?? "") : markerName(marker);
  // A marker that no known card sets (a test ruleset) is named only: there is no card to open.
  if (card === undefined) {
    return (
      <span className="lasting-chip" data-marker={marker} data-beat={beat ?? undefined}>
        <span className="lasting-chip-face">{name}</span>
      </span>
    );
  }
  const said = marker === undefined ? `${name}: still in force` : `${name}: lasting, from ${label(card)}`;
  return (
    <button
      type="button"
      className="lasting-chip"
      data-card={card}
      data-marker={marker}
      data-beat={beat ?? undefined}
      aria-label={`${said}. Open the card`}
      aria-haspopup="dialog"
      onClick={(event) => {
        const button = event.currentTarget;
        askOpenCard(document, card, () => (button.isConnected ? button : document.body).focus());
      }}
    >
      <span className="lasting-chip-face">{name}</span>
    </button>
  );
}

function Summary() {
  const summary = useContext(MoveSummary);
  if (summary === null) return null;
  const { text, replay } = summary;
  return replay === null ? (
    <p className="move-summary" data-testid="move-summary">
      {text}
    </p>
  ) : (
    <button
      type="button"
      className="move-summary"
      data-testid="move-summary"
      aria-label={`${text} Show the move again`}
      onClick={replay}
    >
      {text}
    </button>
  );
}

/** Takes no room of its own: the map's row, its top right corner (lastingChips.css). */
function MoveNotesInner({ frame, label }: Readonly<{ frame: Frame; label: Label }>) {
  return (
    <div className="move-notes">
      <Summary />
      <Chips frame={frame} label={label} />
    </div>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers step over the hooks of what is inside. */
export const MoveNotes = memo(MoveNotesInner);
