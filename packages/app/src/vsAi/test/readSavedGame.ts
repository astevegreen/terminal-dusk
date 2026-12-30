// The saved game against the AI as a test reads it back: under the rules this build ships.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import type { KeyValueStore } from "../../platform/storage.ts";
import { OTHER_RULES, OWNER_SAVED_GAMES, parseSavedGame, savedAiGameKey } from "../savedGame.ts";
import type { SavedAiGame } from "../savedGame.ts";

/** The saved games in slot order; a save from other rules, which no test here expects, throws. */
export async function readSavedGames(store: KeyValueStore): Promise<SavedAiGame[]> {
  const games: SavedAiGame[] = [];
  for (let slot = 0; slot < OWNER_SAVED_GAMES; slot++) {
    const saved = parseSavedGame(await store.get(savedAiGameKey(slot)), firstDeckRuleset.id);
    if (saved === OTHER_RULES) throw new Error("the save is from other rules");
    if (saved !== null) games.push(saved);
  }
  return games;
}

/** The only saved game or null; a second one, which most tests do not expect, throws. */
export async function readSavedGame(store: KeyValueStore): Promise<SavedAiGame | null> {
  const [saved, second] = await readSavedGames(store);
  if (second) throw new Error("more than one game is saved");
  return saved ?? null;
}
