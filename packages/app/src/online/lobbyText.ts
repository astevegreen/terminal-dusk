// The lobby's words: one plain message per refusal code, and how a game's side and result read on screen.
import type { GameStatus, Side } from "@terminal-dusk/engine";
import { isVoided } from "@terminal-dusk/host";
import { gameOverText } from "../displayText.ts";
import type { LobbyRefusal } from "./lobbyHttp.ts";

export const LOBBY_REFUSAL: Record<LobbyRefusal, string> = {
  notSignedIn: "You are signed out. Sign in again, then try again.",
  notEntitled: "Ranked games are for owners of the Full Game.",
  freeGameLimit:
    "Free players have one online game at a time, counting an open invite or a search. Finish or cancel it, or get the Full Game to play more at once.",
  onlineGameLimit: "You already have 20 online games, counting open invites and searches. Finish or cancel one first.",
  inviteNotFound: "No open game has that code. Check it with your friend and try again.",
  inviteExpired: "That invite has expired. Invites last 7 days. Ask your friend for a new code.",
  inviteLimit: "You already have 5 open invites. Cancel one, or wait for a friend to join one, then try again.",
  inviteStarted: "Your friend already joined that invite, so the game has started. It is under My games.",
  ownInvite: "That is your own invite. Send the code to your friend to join.",
  sideRequired: "Pick LIO or SAE to join this game.",
  sideNotChoosable: "This invite already fixes the sides. Join it without picking one.",
  illegalSide: "That side cannot be picked. Pick LIO or SAE.",
  invalidInvite: "Those game settings were not accepted. Check them and try again.",
  limitReached: "You already have 5 ranked games running, counting searches. Finish one, then search again.",
  invalidSeek: "That search was not accepted. Check the choices and try again.",
  ticketNotFound: "That search is already over.",
  tooManyRequests: "Too many tries. Wait a minute, then try again.",
  notAvailable: "Your open invites cannot be shown yet. Their codes still work.",
  network: "Cannot reach the server. Check your connection and try again.",
};

/** Cancel's words for a code that is not open any more, where Join's `inviteNotFound` speaks of a friend's code. */
export const INVITE_GONE = "That invite is no longer open.";

export { SIDE_NAME } from "../displayText.ts";

/** What stands for a player who deleted their account (#744; owner's decision, 2 Dec 2026). */
export const DELETED_PLAYER_NAME = "Deleted player";

function resultLine(status: GameStatus, mySide: Side): string {
  if (status.kind === "active") return "Your game is on";
  if (status.winner === null) return "Game over: a draw";
  return status.winner === mySide ? "Game over: you won" : "Game over: you lost";
}

/**
 * "Your game is on", or "Game over" with a win, loss or draw for `mySide`; then "Deleted player" as the opponent when
 * `opponentDeleted`. A game voided by account deletion reads as that alone, never as a result.
 */
export function gameLine(status: GameStatus, mySide: Side, opponentDeleted = false): string {
  if (status.kind === "over" && isVoided(status)) return gameOverText(status, mySide);
  const line = resultLine(status, mySide);
  return opponentDeleted ? `${line}. Opponent: ${DELETED_PLAYER_NAME}` : line;
}
