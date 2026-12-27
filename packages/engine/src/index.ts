// Public entry point of the rules engine. Only the exports listed in .claude/rules/engine.md belong here.
export { pointsBonus } from "./abilities.ts";
export { apply } from "./apply.ts";
export { isBattleground } from "./battlegrounds.ts";
export { closedRegions, isRegionClosed } from "./closedRegions.ts";
export { createGame } from "./createGame.ts";
export { credibilityRequired } from "./credibility.ts";
export { interveneTargets } from "./intervening.ts";
export { legalAnswers, pendingFor } from "./decisions.ts";
export { ENGINE_VERSION } from "./engineVersion.ts";
export { eventsFor } from "./events.ts";
export { controller, placementCost, standings } from "./influence.ts";
export type { CountryStanding } from "./influence.ts";
export { interventionPreview } from "./intervening.ts";
export type { InterventionPreview } from "./intervening.ts";
export { leadTieFirst } from "./leadOrder.ts";
export { modifiedOps } from "./modifiers.ts";
export { pointsParts } from "./pointsParts.ts";
export type { PointsPart, PointsParts } from "./pointsParts.ts";
export { regionStanding } from "./scoring.ts";
export type { RegionLevel, RegionStanding } from "./scoring.ts";
export { seedHash } from "./sha256.ts";
export { techRaceCost, techStepPowers } from "./techRace.ts";
export type { TechPower } from "./techRace.ts";
export { insideSpendLimit } from "./spendLimit.ts";
export { DECKS, SIDES } from "./types.ts";
export { verifyGame } from "./verifyGame.ts";
export { hiddenPart, reconstruct, viewFor } from "./views.ts";
export type {
  AbilityBonus,
  AbilityEvent,
  AbilityId,
  AbilityReady,
  AbilityRedraw,
  AbilityState,
  ActionAnswer,
  ActionOptions,
  ActiveModifier,
  ActiveTrigger,
  Answer,
  AnswerValue,
  BidOptions,
  Binding,
  BothAnswers,
  CardDef,
  CardDrawn,
  CardDrawnHidden,
  CardId,
  Condition,
  ContingencyDeck,
  ContingencyDeckReshuffled,
  ContingencyDrawn,
  Country,
  CountryId,
  CredibilityBand,
  CredibilityExcused,
  CredibilityGap,
  CredibilityState,
  CredibilityTurn,
  Decision,
  DecisionKind,
  DecisionOptions,
  DeckId,
  DrawPileReshuffled,
  Duration,
  EngineError,
  EngineErrorCode,
  EraEntry,
  EraEventDef,
  EraEventStarted,
  EraId,
  EraStarted,
  OpeningBid,
  OpeningOrderChosen,
  OpeningRevealed,
  OpeningState,
  CardPlayed,
  EscalationChanged,
  EscalationCrisis,
  EscalationEvent,
  EventKind,
  Frame,
  GameEvent,
  GameMap,
  GameState,
  GameStatus,
  CardsDiscarded,
  HandRevealed,
  HandRevealedHidden,
  HiddenCounts,
  HiddenPart,
  HookId,
  InfluenceEntry,
  InfluenceChanged,
  InfluencePlaced,
  Intervened,
  MapCredibility,
  MapOpening,
  MapScoring,
  MapTechRace,
  MarkerEvent,
  MetaState,
  ModifierEnded,
  ModifierExpiry,
  ModifierSpec,
  ModifierStarted,
  OmniscientView,
  PlaceOptions,
  PlayerView,
  PlayPassed,
  PlayUse,
  PlayUses,
  PointsAction,
  PointsSpent,
  PrivateState,
  PublicEvent,
  PublicMeta,
  PublicState,
  Realigned,
  RealignOptions,
  Region,
  RegionAmounts,
  RegionId,
  RegionScored,
  ReplayViewer,
  Result,
  Ruleset,
  RulesetId,
  ScoreChanged,
  ScoreEvent,
  ScoringCapped,
  SecretState,
  Seed,
  Setup,
  SetupMap,
  Side,
  SideAbility,
  Step,
  TechRaceAttempted,
  TechRaceState,
  TechStep,
  TriggerEnded,
  TriggerEvent,
  TriggerFired,
  TriggerFilter,
  TriggerSet,
  UnrevealedPick,
  VarName,
  VarValue,
  Viewer,
  Visibility,
} from "./types.ts";
