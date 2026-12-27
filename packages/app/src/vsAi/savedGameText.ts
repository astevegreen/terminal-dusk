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

/** The saved game in one line, such as "You have a saved game: The short game. You play LIO. AI difficulty: Easy." */
export const savedGameLine = ({ game, human, tier }: SavedAiGame): string =>
  `You have a saved game: ${SAVED_GAME_NAME[game]}. You play ${SIDE_NAME[human]}. ${difficultyText(tier)}.`;
