// Who made a move (#892; Decision (architect) on #892): the side of the last event that names one. The move queue uses it
// to tell one side's move from the next, and the move summary to say whose move it was.
import type { GameEvent, Side } from "@terminal-dusk/engine";

export const actor = (events: readonly GameEvent[]): Side | undefined =>
  events.findLast((event): event is GameEvent & { side: Side } => "side" in event)?.side;
