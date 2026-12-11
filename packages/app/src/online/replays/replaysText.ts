// The words of one row on the home menu's Replays screen: the side the player played, the result as My games reads it
// (lobbyText.ts gameLine), and when the game ended, counted in calendar days on the device's clock.
import type { MyGame } from "../myGames.ts";
import { SIDE_NAME, gameLine } from "../lobbyText.ts";

const DAY = 24 * 60 * 60 * 1000;

/** Midnight at the start of the device's local day that holds `time`. */
const dayStart = (time: number): number => {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "Ended today", "Ended yesterday" or "Ended N days ago", by the device's calendar; a time ahead of `now` is today. */
export function endedText(ended: number, now: number): string {
  // Rounded, so a day an hour short or long at a clock change still counts as one.
  const days = Math.max(0, Math.round((dayStart(now) - dayStart(ended)) / DAY));
  if (days === 0) return "Ended today";
  if (days === 1) return "Ended yesterday";
  return `Ended ${days} days ago`;
}

/** "You played LIO. Game over: you won. Ended yesterday", with a deleted opponent named as My games names one. */
export function replayLine(game: MyGame, now: number): string {
  const result = gameLine(game.status, game.mySide, game.opponentDeleted === true);
  return `You played ${SIDE_NAME[game.mySide]}. ${result}. ${endedText(game.updatedAt, now)}`;
}
