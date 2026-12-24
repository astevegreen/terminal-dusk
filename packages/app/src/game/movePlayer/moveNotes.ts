// What the move player gives the screen besides the beat (#892): the recap of the rival's move, and the log
// line whose countries the map outlines. Kept out of MovePlayer.tsx to keep it short.
import type { CardId, CountryId } from "@terminal-dusk/engine";
import { useCallback, useEffect, useMemo, useState } from "react";
import { eraText, mapNames } from "../../displayText.ts";
import type { Label } from "../../displayText.ts";
import { actorAt, ownPlayAfter } from "./moveActor.ts";
import { beatNow, playing } from "./moveQueue.ts";
import type { MoveRecord, MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { LogOutlineValue, MoveSummaryValue } from "./movePlaying.ts";

/** The rival's lead card that `move` resolves, or null when it is another play: no event names it as it resolves, but
 *  the frame says who picked the card in play (see ownPlayAfter). */
function leadOf(move: MoveRecord | null): CardId | null {
  for (const { view, viewer } of move?.frames ?? []) {
    const { playsMade, stack, inPlay, inPlayBy } = view.public;
    const by = inPlayBy[0];
    if (playsMade === 0 && stack.length > 0 && by !== undefined && by !== null && by !== viewer)
      return inPlay[0] ?? null;
  }
  return null;
}

/** Whether a beat of the rival's plays now. Events that name no side at all are of the play going on. */
function rivalPlaying(state: MoveState): boolean {
  const beat = beatNow(state);
  const frame = state.queue[0]?.frame;
  if (beat === undefined || frame === undefined) return false;
  const by = actorAt(frame.events, beat.index);
  return by === undefined ? !ownPlayAfter(state.ownPlay, frame) : by !== frame.viewer;
}

/** Whether `move` showed a new turn's lead cards: the rival has moved again, even when its lead leaves nothing to tell. */
const newLeads = (move: MoveRecord | null): boolean =>
  move?.frames.some(({ events }) => events.some((event) => event.kind === "openingRevealed")) ?? false;

/** A recap, and which move it is of. */
type Recap = { lines: readonly string[]; key: string };

/**
 * The recap of the rival's last move, which stays while the player acts, until they tap it away (owner, 24 Dec 2026) or
 * the rival's next move has played or a new turn's lead cards are shown; it is not there while the rival's own events
 * play. `replay` is what "Show again" does, or null where there is nothing to show again; only the move just shown can
 * be, so it goes once the player has acted.
 */
export function useMoveSummary(state: MoveState, replay: (() => void) | null, label: Label): MoveSummaryValue | null {
  const { shown, trail, move, ownPlay } = state;
  const rivalPlays = rivalPlaying(state);
  const hidden = playing(state) || state.walk;
  const live = useMemo((): Recap | null => {
    if (hidden) return null;
    const names = { ...mapNames(shown.view.public), card: label, era: eraText };
    const lines = moveSummary(trail, shown.viewer, names, ownPlay, leadOf(move));
    return lines === null ? null : { lines, key: `${move?.before.seq ?? "start"} ${lines.join(" ")}` };
  }, [hidden, trail, shown, move, ownPlay, label]);
  const [last, setLast] = useState<Recap | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  // Set while drawing, only when they differ, so nothing waits for an effect (see useLogOutline).
  const kept = live ?? (!hidden && newLeads(move) ? null : last);
  if (kept?.key !== last?.key) setLast(kept);
  const recap = rivalPlays || state.walk ? null : kept;
  const again = live === null || move === null ? null : replay;
  return useMemo(() => {
    if (recap === null || recap.key === closed) return null;
    return { lines: recap.lines, replay: again, close: () => setClosed(recap.key) };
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
