// The List keeps its Place, Intervene and Realign buttons, switched off, while the viewer's own answer is sent or shown
// (27 Dec 2026 playtest). Taking them away and back made the List shorter and longer again, so it jumped away from the
// country the player was filling, and the keyboard lost its place.
import { useMemo, useRef } from "react";
import type { MapPicks } from "./mapPicks.ts";

/**
 * The picks the List draws: `picks` while there are any; else, while `busy` (the viewer's own answer is on its way or
 * its beat plays), the last ones, paused. Undefined otherwise.
 */
export function useListPicks(picks: MapPicks | undefined, busy: boolean): MapPicks | undefined {
  const last = useRef<MapPicks | undefined>(undefined);
  if (picks !== undefined || !busy) last.current = picks;
  const kept = last.current;
  return useMemo(() => picks ?? (kept === undefined ? undefined : { ...kept, paused: true }), [picks, kept]);
}
