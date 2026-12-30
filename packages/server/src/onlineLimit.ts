// The refusals for a player who already has as many online games as they may (docs/architecture.md, "The free and paid
// limits"). A running match, an open invite and a ranked search each count as one game. The stores count and save in one
// step (`online_game_count` in SQL), so two requests at once can't both take the last place.
import { FREE_ONLINE_GAMES } from "@terminal-dusk/host";

export type OnlineLimitCode = "freeGameLimit" | "onlineGameLimit";

/** The refusal for a player at `limit`: the free player's names the Full Game, an owner's does not. */
export function onlineLimitRefusal(limit: number): { code: OnlineLimitCode; message: string } {
  if (limit <= FREE_ONLINE_GAMES) {
    return {
      code: "freeGameLimit",
      message: "Free players have one online game at a time, counting an open invite or a search.",
    };
  }
  return {
    code: "onlineGameLimit",
    message: `You already have ${limit} online games, counting open invites and searches.`,
  };
}
