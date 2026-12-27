// Which game against the AI each home entry opens for this player (#686; split from App.tsx).
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";

/** The home entries that open a game against the AI. */
export type AiEntry = "vsAi" | "vsAiFree" | "vsAiFuture";

/** The games the app is given, any of them possibly left out. */
type GivenGames = Readonly<{
  game?: VsAiGame | undefined;
  mapGame?: VsAiGame | undefined;
  freeGame?: VsAiGame | undefined;
  futureGame?: VsAiGame | undefined;
  freeMapGame?: VsAiGame | undefined;
}>;

/**
 * The game each screen against the AI plays for this player (#686). An owner of the Full Game gets each screen's own
 * game and no offer; the free game's screen is still the Era 1 game. A free player gets that Era 1 game, on the
 * six-region map, on every screen a saved or online game opens (the home menu opens the offer instead, #1103), and each ends with the Full Game offer; on a Full Game screen its side picker's note
 * says which game that screen is for and that this is the free one (#913).
 */
export function playerGames(given: GivenGames, owns: boolean) {
  const games = vsAiGames(given);
  if (owns) return { ...games, vsAiFree: games.vsAiFree && { ...games.vsAiFree, offerFullGame: false } };
  const free = games.vsAiFree;
  return {
    vsAi: inPlaceOf(FULL_GAME_NAMES.vsAi, free),
    vsAiFree: free,
    vsAiFuture: inPlaceOf(FULL_GAME_NAMES.vsAiFuture, free),
  };
}

/** What a free player is told each Full Game screen is for, before its note says what they play instead (#913). */
export const FULL_GAME_NAMES = { vsAi: "The base game, all three eras,", vsAiFuture: "The 1991 to 2027 game" } as const;

/** The free game, played on a Full Game screen: its note first says the screen's own game is the Full Game's. */
function inPlaceOf(name: string, free: VsAiGame | undefined): VsAiGame | undefined {
  if (!free) return free;
  const note = `${name} is part of the Full Game. This is ${free.note.charAt(0).toLowerCase()}${free.note.slice(1)}`;
  return { ...free, note };
}

/**
 * The game each screen has, on the six-region map where the app gives one (#767): its own, or `game` when it has none.
 * The free game's screen ends with the Full Game offer (#668); playerGames decides who plays which.
 */
export function vsAiGames({ game, mapGame, freeGame, futureGame, freeMapGame }: GivenGames) {
  const free = freeMapGame ?? freeGame ?? game;
  return {
    vsAi: mapGame ?? game,
    vsAiFree: free && { ...free, offerFullGame: true },
    vsAiFuture: futureGame ?? game,
  };
}
