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
  illegalAnswer: "That is not one of the answers the game allows.",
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

/** The refusal as the screen's line reads it; a code the table does not know (a server's own) is shown as given. */
export function refusalLine(code: string): string {
  return `Refused: ${Object.hasOwn(REFUSAL_TEXT, code) ? REFUSAL_TEXT[code as keyof typeof REFUSAL_TEXT] : code}`;
}
