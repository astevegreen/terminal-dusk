// The side picker with the device's saved games beside it (playtest, 27 Dec 2026): the page offers to continue the one
// played last, and asks before a new game takes the place of one, which it does only for a player with no room for more
// (placeOfNewGame.ts). Nothing is asked for a save the player has not moved in yet, nor for one that can't be continued
// (other rules, or a game the app no longer has).
import type { RulesetId, Side } from "@terminal-dusk/engine";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { KeyValueStore } from "../platform/storage.ts";
import { openable, placeOfNewGame } from "./placeOfNewGame.ts";
import type { Place } from "./placeOfNewGame.ts";
import { FREE_SAVED_GAMES, readAiGames } from "./savedGame.ts";
import type { KeptAiGame, KeptSave, SavedAiGame } from "./savedGame.ts";
import { savedGameLine, savedGameText } from "./savedGameText.ts";
import { REPLACES_SAVED, SidePicker, replacesOldest } from "./sidePicker.tsx";
import type { SavedGameNote } from "./sidePicker.tsx";

/** How a saved game is opened from here: App knows which of its screens each belongs to. */
export type Continuing = Readonly<{
  canOpen: (saved: SavedAiGame) => boolean;
  open: (saved: KeptAiGame) => void;
}>;

const NONE_OPEN = (): boolean => false;

/** The saves on the device. A failed read is no save. */
async function readSaves(store: KeyValueStore, rules: RulesetId): Promise<KeptSave[]> {
  try {
    return await readAiGames(store, rules);
  } catch {
    // A store that can't be read has nothing to continue.
    return [];
  }
}

export function SidePage({
  onPick,
  note,
  notice,
  onBack,
  store,
  rules,
  continuing,
  keeps = FREE_SAVED_GAMES,
}: Readonly<{
  /** Starts a new game as `side`, saved in `slot`. */
  onPick: (side: Side, slot: number) => void;
  note?: string | undefined;
  notice?: ReactNode;
  onBack?: (() => void) | undefined;
  /** Where the saved games are kept; left out for a game that is never saved, which replaces none. */
  store?: KeyValueStore | undefined;
  rules?: RulesetId | undefined;
  continuing?: Continuing | undefined;
  /** How many unfinished games this player may keep; a free player's when left out. */
  keeps?: number | undefined;
}>) {
  const [shown, setShown] = useState<readonly KeptSave[]>([]);
  // A picked side, and the saves as they were read after it was picked: another tab may have saved a game since the page
  // opened, and a new game must not land on it.
  const [wanted, setWanted] = useState<Side | null>(null);
  const [current, setCurrent] = useState<readonly KeptSave[] | null>(null);
  useEffect(() => {
    if (store === undefined || rules === undefined) return;
    let live = true;
    void (async () => {
      const saves = await readSaves(store, rules);
      if (live) setShown(saves);
    })();
    return () => {
      live = false;
    };
  }, [store, rules]);
  const canOpen = continuing?.canOpen ?? NONE_OPEN;
  const place: Place | null = wanted !== null && current ? placeOfNewGame(current, keeps, canOpen) : null;
  const starts = place !== null && place.loses === null;
  // An effect, so an owner whose purchase is still being checked goes on by themselves once `keeps` says there is room.
  useEffect(() => {
    if (starts && wanted !== null) onPick(wanted, place.slot);
  }, [starts]);
  const pick = async (side: Side): Promise<void> => {
    if (store === undefined || rules === undefined) {
      onPick(side, 0);
      return;
    }
    setWanted(side);
    setCurrent(null);
    setCurrent(await readSaves(store, rules));
  };
  const games = openable(current ?? shown, canOpen);
  const last = games[0];
  const loses = place?.loses;
  const asking: SavedGameNote["asking"] =
    place && loses && wanted !== null
      ? {
          warning: games.length === 1 ? REPLACES_SAVED : replacesOldest(games.length),
          game: savedGameText(loses),
          onReplace: () => onPick(wanted, place.slot),
          onKeep: () => setWanted(null),
        }
      : null;
  const saved = last
    ? { text: savedGameLine(last, games.length), onContinue: () => continuing?.open(last), asking }
    : null;
  return <SidePicker onPick={(side) => void pick(side)} note={note} notice={notice} onBack={onBack} saved={saved} />;
}
