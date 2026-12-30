// How a saved game against the AI is named: on Continue game and on the side picker.
import { SIDE_NAME } from "../sideName.ts";
import { difficultyText } from "./difficulty.tsx";
import type { SavedAiGame, SavedGameKey } from "./savedGame.ts";

/** The saved game's name, by the game it is. */
export const SAVED_GAME_NAME: Record<SavedGameKey, string> = {
  mapGame: "The base game",
  freeMapGame: "The short game",
  futureGame: "The 1991 to 2027 game",
};

/** When a game was last played, on the player's own clock, such as "29 Dec, 14:05". */
const timeText = (at: number): string =>
  new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** A saved game in words: "The short game. You play LIO. AI difficulty: Easy. Last played 29 Dec, 14:05." */
export const savedGameText = ({ game, human, tier, savedAt }: SavedAiGame): string =>
  `${SAVED_GAME_NAME[game]}. You play ${SIDE_NAME[human]}. ${difficultyText(tier)}.` +
  (savedAt === undefined ? "" : ` Last played ${timeText(savedAt)}.`);

/** What the side picker says of `count` saved games, the last played of which is `last`. */
export const savedGameLine = (last: SavedAiGame, count: number): string =>
  count === 1
    ? `You have a saved game: ${savedGameText(last)}`
    : `You have ${count} saved games, all under Continue game. The last one you played: ${savedGameText(last)}`;
