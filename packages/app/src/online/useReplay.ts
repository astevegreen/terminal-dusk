// A finished online game's replay, asked for once when the game is over (#811, Part B). Shared by the watch link's
// screen and the player's game screen; it lives here so neither imports the other.
import { useEffect, useState } from "react";
import type { LoadReplay } from "./replayHttp.ts";
import type { WatchReplay } from "./watch/WatchView.tsx";

/** The replay for a finished game: the recording, "expired", or "none" when there is no loader, nothing, or a failure. */
export async function replayFor(load: LoadReplay | undefined, matchId: string): Promise<Exclude<WatchReplay, null>> {
  if (load === undefined) return "none";
  return (await load(matchId).catch(() => null)) ?? "none";
}

/**
 * What a screen is given for a finished game: asks `load` once, only once `over`; null until it answers. A failure or
 * nothing is "none". It never asks while the game is being played.
 */
export function useReplay(over: boolean, matchId: string, load: LoadReplay | undefined): WatchReplay {
  const [replay, setReplay] = useState<WatchReplay>(null);
  useEffect(() => {
    if (!over) return;
    let current = true;
    void replayFor(load, matchId).then((found) => {
      if (current) setReplay(found);
    });
    return () => {
      current = false;
    };
  }, [over, matchId, load]);
  return replay;
}
