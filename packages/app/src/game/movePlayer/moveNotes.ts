// What the move player gives the screen besides the beat (#892): the recap of the rival's move, and the log
// line whose countries the map outlines. Kept out of MovePlayer.tsx to keep it short.
import type { CountryId, Viewer } from "@terminal-dusk/engine";
import { useCallback, useEffect, useMemo, useState } from "react";
import { eraText, mapNames } from "../../displayText.ts";
import type { Label } from "../../displayText.ts";
import { actorAt, ownPlayAfter } from "./moveActor.ts";
import { causesOf } from "./moveCause.ts";
import { beatNow, playing } from "./moveQueue.ts";
import type { MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { LogOutlineValue, MoveSummaryValue } from "./movePlaying.ts";

/** The recap's lines for the move `state` has just shown, or null when it has none of its own. */
export function recapLines(state: MoveState, label: Label): string[] | null {
  const { shown, trail, earlier, move, ownPlay } = state;
  const names = { ...mapNames(shown.view.public), card: label, era: eraText };
  return moveSummary(trail, shown.viewer, names, ownPlay, causesOf(move, shown), earlier);
}

/** Whether a beat of the rival's plays now. Events that name no side at all are of the play going on. */
function rivalPlaying(state: MoveState): boolean {
  const beat = beatNow(state);
  const frame = state.queue[0]?.frame;
  if (beat === undefined || frame === undefined) return false;
  const by = actorAt(frame.events, beat.index);
  return by === undefined ? !ownPlayAfter(state.ownPlay, frame) : by !== frame.viewer;
}

/** A recap, who it was told to, which telling it is of (MoveState.telling), and the newest lead cards shown when it was
 *  told (MoveState.leadsAt). */
type Recap = { lines: readonly string[]; viewer: Viewer; telling: number; key: string; leadsAt: number | null };

/** The lines of `recap` that the viewer has not tapped away: a telling that grows does not bring back those closed. */
export function unclosed(recap: Recap, closed: Recap | null): readonly string[] {
  if (closed?.telling !== recap.telling) return recap.lines;
  const from = recap.lines.findIndex((line, i) => line !== closed.lines[i]);
  return from < 0 ? [] : recap.lines.slice(from);
}

/**
 * The recap of the rival's last move, which stays while the player acts, until they tap it away (owner, 24 Dec 2026) or
 * the rival's next move has played or a new turn's lead cards are shown; it is not there while the rival's own events
 * play. `replay` is what "Show again" does, or null where there is nothing to show again; only the move just shown can
 * be, so it goes once the player has acted.
 */
export function useMoveSummary(state: MoveState, replay: (() => void) | null, label: Label): MoveSummaryValue | null {
  const { move, telling } = state;
  const rivalPlays = rivalPlaying(state);
  const hidden = playing(state) || state.walk;
  const live = useMemo((): Recap | null => {
    if (hidden) return null;
    const lines = recapLines(state, label);
    if (lines === null) return null;
    const key = `${telling} ${lines.join(" ")}`;
    return { lines, viewer: state.shown.viewer, telling, key, leadsAt: state.leadsAt };
  }, [hidden, state, telling, label]);
  const [last, setLast] = useState<Recap | null>(null);
  const [closed, setClosed] = useState<Recap | null>(null);
  // Set while drawing, only when they differ, so nothing waits for an effect (see useLogOutline).
  // Newer lead cards than the recap's: the rival has moved again, even when its lead leaves nothing to tell. The screen
  // need not have stood still on the frame that showed them.
  // The developer's view can change sides under the same screen: the other side's recap is not this side's to read.
  const still = last?.viewer === state.shown.viewer && last.leadsAt === state.leadsAt ? last : null;
  const kept = live ?? still;
  if (kept?.key !== last?.key) setLast(kept);
  const recap = rivalPlays || state.walk ? null : kept;
  const again = live === null || move === null ? null : replay;
  return useMemo(() => {
    if (recap === null) return null;
    const lines = unclosed(recap, closed);
    if (lines.length === 0) return null;
    return { lines, replay: again, close: () => setClosed(recap) };
  }, [recap, closed, again]);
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
