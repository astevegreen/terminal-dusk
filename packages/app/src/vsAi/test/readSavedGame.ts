// The saved game against the AI as a test reads it back: under the rules this build ships.
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import type { KeyValueStore } from "../../platform/storage.ts";
import { OTHER_RULES, readAiGame } from "../savedGame.ts";
import type { SavedAiGame } from "../savedGame.ts";

/** The saved game or null; a save from other rules, which no test here expects, throws. */
export async function readSavedGame(store: KeyValueStore): Promise<SavedAiGame | null> {
  const read = await readAiGame(store, firstDeckRuleset.id);
  if (read === OTHER_RULES) throw new Error("the save is from other rules");
  return read;
}
