// Gives the screen the move's summary and the log's outline (#892; moveNotes.ts). One small component between the move
// player's state and the screen, so MovePlayer.tsx only has to mount it.
import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { Label } from "../../displayText.ts";
import { memo, useCallback, useMemo } from "react";
import { useLogOutline, useMoveSummary } from "./moveNotes.ts";
import { replayMove } from "./moveQueue.ts";
import type { Beat, MoveOptions, MoveState } from "./moveQueue.ts";
import { LogOutline, MoveSummary, OutlinedCountries } from "./movePlaying.ts";

type Props = {
  state: MoveState;
  options: MoveOptions;
  setState: Dispatch<SetStateAction<MoveState>>;
  /** How the summary names the card played (#891). */
  label: Label;
  /** The beat playing now: a new beat ends the log's outline. */
  beat: Beat | undefined;
  children: ReactNode;
};

function NotesProviderInner({ state, options, setState, label, beat, children }: Readonly<Props>) {
  const replay = useCallback(() => setState((s) => replayMove(s, options)), [setState, options]);
  // Tapping the summary is offered only when the move can be shown again (replayMove leaves the state as it is for a move
  // that scores an era, or that has nothing to watch): otherwise the line is plain words, not a button that does nothing.
  const canReplay = useMemo(() => replayMove(state, options) !== state, [state, options]);
  const summary = useMoveSummary(state, canReplay ? replay : null, label);
  const outline = useLogOutline(state.shown, beat);
  return (
    <MoveSummary.Provider value={summary}>
      <LogOutline.Provider value={outline.value}>
        <OutlinedCountries.Provider value={outline.countries}>{children}</OutlinedCountries.Provider>
      </LogOutline.Provider>
    </MoveSummary.Provider>
  );
}

/** Wrapped in `memo`, like MovePlayer: the test walkers step over its hooks into `children`. */
export const NotesProvider = memo(NotesProviderInner);
