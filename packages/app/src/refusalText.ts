// A plain sentence for each code the engine or the host can refuse an answer with (#785's refused-action screenshot
// showed "Refused: illegalAnswer"). Each sentence says only what the code means where the engine or host raises it
// (packages/engine/src/types.ts `EngineErrorCode`, packages/host/src/types.ts `HostErrorCode`); the table is complete
// by type, so a new code does not build until it has its words.
import type { EngineErrorCode } from "@terminal-dusk/engine";
import type { HostErrorCode } from "@terminal-dusk/host";

export const REFUSAL_TEXT: Readonly<Record<EngineErrorCode | HostErrorCode, string>> = {
  invalidSeed: "The game's seed is not valid.",
  invalidRuleset: "The game's rules are not valid.",
  invalidSetup: "The game's setup is not valid.",
  seedMismatch: "The game's setup does not match its seed.",
  rulesetMismatch: "Those are not the rules this game started with.",
  unknownDecision: "That is not a question the game is asking.",
  wrongSide: "That question belongs to the other side.",
  illegalAnswer: "That is not a legal answer.",
  gameOver: "The game is already over.",
  notSupported: "The game cannot take that kind of answer yet.",
  stepBudgetExceeded: "That would take more steps than the game allows in one go.",
  invalidProgram: "A card's instructions could not be carried out.",
  alreadyAnswered: "That side has already answered this question.",
  unfinishedLog: "The record of answers ends before the game does.",
  invalidConfig: "The game's settings are not valid.",
  invalidTime: "The time given is not valid.",
  notPlayer: "That player is not in this game.",
  staleSeq: "The game has moved on since that answer was made.",
  verifyFailed: "Replaying the game did not give the same result.",
  gameNotOver: "The game is still being played.",
  notDue: "No deadline is due in this game.",
  pastDeadline: "The deadline for that answer has passed.",
  notEntitled: "That needs the Full Game.",
};

/**
 * Codes that are not the game refusing a move: the server, the connection, the lesson or the AI failing (#1156, P5).
 * Their line never starts with "Refused:", which would suggest an illegal move.
 */
export const FAILURE_TEXT: Readonly<Record<string, string>> = {
  networkError: "Could not reach the server. Check your connection and try again.",
  notSignedIn: "You are signed out. Sign in again, then try again.",
  matchNotFound: "The server cannot find this game.",
  unknownRuleset: "The server does not know this game's rules. Update the app, then try again.",
  storageFailed: "The server could not keep that move. Try again.",
  internalError: "The server had a problem. Try again in a moment.",
  methodNotAllowed: "The server did not take that. Try again in a moment.",
  notInLesson: "The lesson asks for a different answer here.",
};

/** A plain sentence for `code` when the table knows it, else the code as given, so nothing is hidden. */
export function codeWords(code: string): string {
  if (Object.hasOwn(FAILURE_TEXT, code)) return FAILURE_TEXT[code]!;
  if (code === "noAnswer") return "it could not choose a move.";
  return Object.hasOwn(REFUSAL_TEXT, code) ? REFUSAL_TEXT[code as keyof typeof REFUSAL_TEXT] : code;
}

/** The refusal as the screen's line reads it: a failure in its own words, a refused answer after "Refused:". */
export function refusalLine(code: string): string {
  return Object.hasOwn(FAILURE_TEXT, code) ? FAILURE_TEXT[code]! : `Refused: ${codeWords(code)}`;
}

/** The AI's failure as its line reads it: a refused answer after "AI refused:", any other failure in its own words. */
export function aiRefusalLine(code: string): string {
  return Object.hasOwn(FAILURE_TEXT, code) ? FAILURE_TEXT[code]! : `AI refused: ${codeWords(code)}`;
}

/** Shown once when the device refuses to keep a game against the AI (#1156, P11). */
export const SAVE_REFUSED =
  "This game cannot be saved on this device, so Continue game will not find it. A private window or full storage can cause this.";

/** Shown when a saved game against the AI will not replay under its own rules, so it opens no game. */
export const SAVED_GAME_STUCK = "Your saved game cannot be opened. A new game takes its place.";

/** The button that takes a saved game that cannot be played off the device. */
export const REMOVE_SAVED = "Remove the saved game";

/** Why a game could not start, in a sentence. */
export function startFailureLine(code: string | null): string {
  if (code === null) return "Could not start the game.";
  return `Could not start the game: ${codeWords(code)}`;
}
