// The points a card in the viewer's own hand would give if played for its points now, and what changed them (#914;
// Decision (architect) on #914). Worked out from the frame alone, so every transport has it, online games too: its
// public part, through the engine's own `pointsParts`, the sum the engine then spends. The app names the parts; it
// works out no rule itself (hard rules 1 and 2).
import { pointsParts } from "@terminal-dusk/engine";
import type { CardId, PointsParts } from "@terminal-dusk/engine";
import type { Frame } from "./types.ts";

/** A card's points now from its `printed` value, and the parts; null when the frame has no side of its own. */
export type HandPoints = (card: CardId, printed: number) => PointsParts | null;

/**
 * The points each card the viewer holds would give it now if played for its points: the opsValue modifiers in force
 * for its side, the floor of 0, and its Unified command's bonus when ready. Null for a spectator, who has no hand.
 * The value is now's: an event that runs before the points (a rival card's, played event first) may still change it.
 */
export function handPointsIn(frame: Frame): HandPoints {
  const { viewer } = frame;
  if (viewer === "spectator") return () => null;
  const pub = frame.view.public;
  return (_card, printed) => pointsParts(pub, printed, viewer);
}
