// Where a new game against the AI is saved, and which saved game it would replace (docs/design/screen-layout.md, "Home
// menu screens"). A player under their limit loses nothing; one at it is asked first (sidePage.tsx).
import { OWNER_SAVED_GAMES, isFromOtherRules } from "./savedGame.ts";
import type { KeptAiGame, KeptSave, SavedAiGame } from "./savedGame.ts";

/** Whether the player has made a move in `saved`, so that replacing it loses something. */
const playedIn = (saved: SavedAiGame): boolean => saved.moves.some((move) => move.side === saved.human);

/** The games played last come first; one with no time was saved before times were kept, so it is the oldest. */
export const byLastPlayed = (a: SavedAiGame, b: SavedAiGame): number => (b.savedAt ?? 0) - (a.savedAt ?? 0);

/** The saves that can be continued, last played first. */
export const openable = (saves: readonly KeptSave[], canOpen: (saved: SavedAiGame) => boolean): KeptAiGame[] =>
  saves.filter((kept): kept is KeptAiGame => !isFromOtherRules(kept) && canOpen(kept)).sort(byLastPlayed);

/** A new game's slot, and the game the player would lose by it, if any. */
export type Place = Readonly<{ slot: number; loses: KeptAiGame | null }>;

/**
 * The slot of a new game for a player who may keep `limit` games. In order: a game the player has not moved in yet,
 * which loses nothing; at the limit, the game played longest ago; an unused slot; and with as many saves as the limit,
 * some of which can't be continued, one of those.
 */
export function placeOfNewGame(
  saves: readonly KeptSave[],
  limit: number,
  canOpen: (saved: SavedAiGame) => boolean,
): Place {
  const games = openable(saves, canOpen);
  const untouched = games.find((game) => !playedIn(game));
  if (untouched) return { slot: untouched.slot, loses: null };
  const oldest = games.at(-1);
  if (oldest && games.length >= limit) return { slot: oldest.slot, loses: oldest };
  const used = new Set(saves.map(({ slot }) => slot));
  const dead = saves.find(({ slot }) => !games.some((game) => game.slot === slot));
  if (dead && used.size >= limit) return { slot: dead.slot, loses: null };
  let slot = 0;
  while (used.has(slot) && slot < OWNER_SAVED_GAMES - 1) slot++;
  return { slot, loses: null };
}
