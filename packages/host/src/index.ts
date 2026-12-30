// Public entry point of MatchHost (docs/architecture.md, Decision 3).
export { hostCreate } from "./hostCreate.ts";
export { hostSubmit } from "./hostSubmit.ts";
export { hostTimeout } from "./hostTimeout.ts";
export { hostDeadline } from "./hostDeadline.ts";
export { hostArchive } from "./hostArchive.ts";
export { hostVoid, isVoided, RULES_CHANGED_REASON, VOID_REASON } from "./hostVoid.ts";
export type { VoidReason } from "./hostVoid.ts";
export { OWNER_KEPT_REPLAYS, REPLAY_KEEP_MS } from "./replayKeep.ts";
export { hostLegalAnswers } from "./hostLegal.ts";
export { choiceNotesIn } from "./choiceNotes.ts";
export type { ChoiceNote, NoteOf } from "./choiceNotes.ts";
export { closedChoices, outOfReachChoices, unavailableIn } from "./unavailable.ts";
export type { ClosedChoice, Unavailable } from "./unavailable.ts";
export { eventSpendNow } from "./eventSpend.ts";
export { handPointsIn } from "./handPoints.ts";
export type { HandPoints } from "./handPoints.ts";
export { techStepPowersIn } from "./techPowers.ts";
export {
  isEntitlement,
  isPlatform,
  FREE_ONLINE_GAMES,
  FULL_ONLINE_GAMES,
  joinRankedRefusal,
  onlineGameLimit,
  ownsFullGame,
  PLATFORMS,
} from "./entitlement.ts";
export type { Entitlement, Platform } from "./entitlement.ts";
export {
  DEVIATION_CEILING,
  DEVIATION_FLOOR,
  displayRating,
  isGlicko2Rating,
  isProvisional,
  PROVISIONAL_GAMES,
  START_RATING,
  TAU,
  updateRating,
} from "./glicko2.ts";
export type { Glicko2Rating, RatedGame } from "./glicko2.ts";
export type {
  DeadlineRule,
  Frame,
  StandInRun,
  HostEffect,
  HostError,
  HostErrorCode,
  HostOutcome,
  HostResult,
  MatchClock,
  MatchConfig,
  MatchDeadline,
  MatchRecord,
  MatchSecret,
  PlayerId,
  ReplayArchive,
  ReplayFrame,
  Submission,
} from "./types.ts";
export { okTutorial, skipTutorial, startTutorial, stepTutorial } from "./tutorial/runner.ts";
export type { TutorialOutput, TutorialRunner } from "./tutorial/runner.ts";
export { tutorialConfig } from "./tutorial/config.ts";
export { neverStuck } from "./tutorial/fallback.ts";
export { rivalLeadAnswer } from "./tutorial/rivalLead.ts";
// The bundled tutorial lessons, for the app, which may not import content (docs/architecture.md, Guardrails).
export { TUTORIAL_LESSONS } from "@terminal-dusk/content";
export type { Lesson, TutorialPiece } from "@terminal-dusk/content";
