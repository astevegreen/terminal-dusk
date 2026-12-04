// What the move player gives the screen besides the beat (#892): the line that sums up the rival's move, and the log
// line whose countries the map outlines. Kept out of MovePlayer.tsx to keep it short.
import type { CountryId } from "@terminal-dusk/engine";
import { useCallback, useEffect, useMemo, useState } from "react";
import { mapNames } from "../../displayText.ts";
import { playing } from "./moveQueue.ts";
import type { MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { LogOutlineValue, MoveSummaryValue } from "./movePlaying.ts";

/**
 * The summary of the move just shown, until the player acts (the trail starts again with their own move). While a move
 * plays there is none; `replay` is what tapping it does, or null where there is nothing to show again.
 */
export function useMoveSummary(state: MoveState, replay: (() => void) | null): MoveSummaryValue | null {
  const { shown, trail, move } = state;
  const hidden = playing(state) || state.walk;
  return useMemo(() => {
    if (hidden) return null;
    const text = moveSummary(trail, shown.viewer, mapNames(shown.view.public).country);
    return text === null ? null : { text, replay: move === null ? null : replay };
  }, [hidden, trail, shown, move, replay]);
}

/**
 * The log line outlined on the map: tapping a line outlines its countries and tapping it again clears them. It also
 * ends with Escape (unless something else took the key), when a beat starts, or when the shown frame changes (the player
 * answered). Closing the log does not end it: a phone's log covers the map. `reset` lists what ends it.
 */
export function useLogOutline(reset: readonly unknown[]): {
  value: LogOutlineValue;
  countries: readonly CountryId[] | null;
} {
  const [outlined, setOutlined] = useState<{ line: number; countries: readonly CountryId[] } | null>(null);
  const toggle = useCallback(
    (line: number, countries: readonly CountryId[]) =>
      setOutlined((was) => (was?.line === line ? null : { line, countries })),
    [],
  );
  useEffect(() => setOutlined(null), reset);
  const open = outlined !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) setOutlined(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const value = useMemo((): LogOutlineValue => ({ line: outlined?.line ?? null, toggle }), [outlined, toggle]);
  return { value, countries: outlined?.countries ?? null };
}
