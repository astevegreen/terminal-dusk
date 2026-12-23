// What the move player gives the screen besides the beat (#892): the line that sums up the rival's move, and the log
// line whose countries the map outlines. Kept out of MovePlayer.tsx to keep it short.
import type { CountryId } from "@terminal-dusk/engine";
import { useCallback, useEffect, useMemo, useState } from "react";
import { mapNames } from "../../displayText.ts";
import type { Label } from "../../displayText.ts";
import { playing } from "./moveQueue.ts";
import type { MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { LogOutlineValue, MoveSummaryValue } from "./movePlaying.ts";

/**
 * The summary of the move just shown, until the player acts (the trail starts again with their own move). While a move
 * plays there is none; `replay` is what tapping it does, or null where there is nothing to show again.
 */
export function useMoveSummary(state: MoveState, replay: (() => void) | null, label: Label): MoveSummaryValue | null {
  const { shown, trail, move, ownPlay } = state;
  const hidden = playing(state) || state.walk;
  return useMemo(() => {
    if (hidden) return null;
    const names = { country: mapNames(shown.view.public).country, card: label };
    const text = moveSummary(trail, shown.viewer, names, ownPlay);
    return text === null ? null : { text, replay: move === null ? null : replay };
  }, [hidden, trail, shown, move, ownPlay, replay, label]);
}

/**
 * The log line outlined on the map: tapping a line outlines its countries and tapping it again clears them. It also
 * ends with Escape (unless something else took the key), when a beat starts, or when the shown frame changes (the player
 * answered). Closing the log does not end it: a phone's log covers the map. The outline remembers the frame and beat it
 * was set in and counts only while both are still current.
 */
export function useLogOutline(
  shown: unknown,
  beat: unknown,
): {
  value: LogOutlineValue;
  countries: readonly CountryId[] | null;
} {
  // The outline remembers the frame and beat it was set in and counts only while they are still current: nothing is
  // set from an effect, so a frame that changes at once, many times over, never queues an update of its own.
  type Set = { line: number; countries: readonly CountryId[]; shown: unknown; beat: unknown };
  const [was, setWas] = useState<Set | null>(null);
  const outlined = was !== null && was.shown === shown && was.beat === beat ? was : null;
  const toggle = useCallback(
    (line: number, countries: readonly CountryId[]) =>
      setWas((prev) =>
        prev?.line === line && prev.shown === shown && prev.beat === beat ? null : { line, countries, shown, beat },
      ),
    [shown, beat],
  );
  const open = outlined !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) setWas(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const value = useMemo((): LogOutlineValue => ({ line: outlined?.line ?? null, toggle }), [outlined, toggle]);
  return { value, countries: outlined?.countries ?? null };
}
