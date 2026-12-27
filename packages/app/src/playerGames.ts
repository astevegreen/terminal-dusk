// Which game against the AI each home entry opens (split from App.tsx). It is the same for every player: every era,
// scenario and difficulty is free (owner, 27 Dec 2026), so what the player owns is not asked here.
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
 * The game each entry plays, on the six-region map where the app gives one (#767): its own, or `game` when it has none.
 * "vsAiFree" is the short game, The Thaw; its name is from when it was the only free one, and the save key keeps it.
 */
export function playerGames({ game, mapGame, freeGame, futureGame, freeMapGame }: GivenGames) {
  return {
    vsAi: mapGame ?? game,
    vsAiFree: freeMapGame ?? freeGame ?? game,
    vsAiFuture: futureGame ?? game,
  };
}
