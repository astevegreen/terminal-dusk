// The side picker with the device's saved game beside it (playtest, 27 Dec 2026): one save is kept, so the page offers to
// continue it, and asks before a new game takes its place. Nothing is asked for a save the player has not moved in yet,
// nor for one that can't be continued (other rules, or a game this player is no longer given).
import type { RulesetId, Side } from "@terminal-dusk/engine";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { KeyValueStore } from "../platform/storage.ts";
import { OTHER_RULES, readAiGame } from "./savedGame.ts";
import type { SavedAiGame } from "./savedGame.ts";
import { savedGameLine } from "./savedGameText.ts";
import { SidePicker } from "./sidePicker.tsx";

/** How a saved game is opened from here: App knows which of its screens each belongs to. */
export type Continuing = Readonly<{
  canOpen: (saved: SavedAiGame) => boolean;
  /** False while what the player owns is not known: a saved game `canOpen` refuses may yet be theirs, so it is asked
   *  about all the same. */
  known: boolean;
  open: (saved: SavedAiGame) => void;
}>;

/** Whether the player has made a move in `saved`, so that replacing it loses something. */
const playedIn = (saved: SavedAiGame): boolean => saved.moves.some((move) => move.side === saved.human);

/** The saved game to continue: undefined while it is read, null when there is none. A failed read is no save. */
function useSaved(
  store: KeyValueStore | undefined,
  rules: RulesetId | undefined,
  continuing: Continuing | undefined,
): SavedAiGame | null | undefined {
  const waits = store !== undefined && rules !== undefined && continuing !== undefined;
  const [saved, setSaved] = useState<SavedAiGame | null | undefined>(waits ? undefined : null);
  useEffect(() => {
    if (store === undefined || rules === undefined) return;
    let live = true;
    const read = async (): Promise<void> => {
      let found: SavedAiGame | null = null;
      try {
        const kept = await readAiGame(store, rules);
        if (kept !== OTHER_RULES) found = kept;
      } catch {
        // A store that can't be read has nothing to continue.
      }
      if (live) setSaved(found);
    };
    void read();
    return () => {
      live = false;
    };
  }, [store, rules]);
  if (continuing === undefined) return null;
  return saved && continuing.known && !continuing.canOpen(saved) ? null : saved;
}

export function SidePage({
  onPick,
  note,
  notice,
  onBack,
  store,
  rules,
  continuing,
}: Readonly<{
  onPick: (side: Side) => void;
  note?: string | undefined;
  notice?: ReactNode;
  onBack?: (() => void) | undefined;
  /** Where the saved game is kept; left out for a game that is never saved, which replaces none. */
  store?: KeyValueStore | undefined;
  rules?: RulesetId | undefined;
  continuing?: Continuing | undefined;
}>) {
  const saved = useSaved(store, rules, continuing);
  const [wanted, setWanted] = useState<Side | null>(null);
  const asks = saved != null && playedIn(saved);
  // A side picked while the save is still being read starts once it is known that nothing is lost.
  const starts = wanted !== null && saved !== undefined && !asks;
  useEffect(() => {
    if (starts) onPick(wanted);
  }, [starts]);
  const pick = (side: Side): void => {
    if (saved !== undefined && !asks) onPick(side);
    else setWanted(side);
  };
  const shown = saved
    ? {
        text: savedGameLine(saved),
        onContinue: continuing?.canOpen(saved) ? () => continuing.open(saved) : null,
        asking: asks && wanted !== null ? { onReplace: () => onPick(wanted), onKeep: () => setWanted(null) } : null,
      }
    : null;
  return <SidePicker onPick={pick} note={note} notice={notice} onBack={onBack} saved={shown} />;
}
