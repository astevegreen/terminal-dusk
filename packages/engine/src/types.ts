// Core engine types: sides, results and the three-compartment game state.
import type { ContingencyDeck, ContingencyDeckReshuffled, ContingencyDrawn, DeckId } from "./contingencyTypes.ts";
import type { AbilityEvent, AbilityState } from "./abilityTypes.ts";
export type { AbilityBonus, AbilityEvent, AbilityId, AbilityReady, AbilityRedraw } from "./abilityTypes.ts";
export type { AbilityState, SideAbility } from "./abilityTypes.ts";
import type { RngState } from "./rng.ts";
export { DECKS } from "./contingencyTypes.ts";
export type { ContingencyDeck, ContingencyDeckReshuffled, ContingencyDrawn, DeckId } from "./contingencyTypes.ts";
import type { EscalationEvent } from "./escalationTypes.ts";
export type { EscalationChanged, EscalationCrisis, EscalationEvent } from "./escalationTypes.ts";
import type { ScoreEvent } from "./scoringTypes.ts";
export type { MapScoring, RegionAmounts, RegionScored, ScoreChanged, ScoreEvent } from "./scoringTypes.ts";
import type { TechRaceAttempted, TechRaceState } from "./techRaceTypes.ts";
export type { MapTechRace, TechRaceAttempted, TechRaceState, TechStep } from "./techRaceTypes.ts";
import type {
  ActiveModifier,
  ActiveTrigger,
  Duration,
  HookId,
  ModifierEnded,
  ModifierSpec,
  ModifierStarted,
  TriggerFilter,
} from "./lastingTypes.ts";
export type {
  ActiveModifier,
  ActiveTrigger,
  Duration,
  HookId,
  ModifierEnded,
  ModifierExpiry,
  ModifierSpec,
  ModifierStarted,
  TriggerFilter,
} from "./lastingTypes.ts";
import type { CardsDiscarded, HandRevealed, HandRevealedHidden } from "./knowledgeTypes.ts";
export type { CardsDiscarded, HandRevealed, HandRevealedHidden } from "./knowledgeTypes.ts";
import type { EraEntry } from "./setupTypes.ts";
export type { EraEntry, Setup } from "./setupTypes.ts";
import type { GameMap, InfluenceEntry } from "./mapTypes.ts";
export type { Country, CountryId, GameMap, InfluenceEntry, Region, RegionId, SetupMap } from "./mapTypes.ts";
import type { InfluencePlaced, Intervened, PointsSpent } from "./placingTypes.ts";
export type {
  ActionAnswer,
  ActionOptions,
  InfluencePlaced,
  Intervened,
  PlaceOptions,
  PointsAction,
  PointsSpent,
} from "./placingTypes.ts";
import type { Realigned } from "./realignTypes.ts";
export type { Realigned, RealignOptions } from "./realignTypes.ts";
import type { AnswerValue, Decision, PlayUse } from "./decisionTypes.ts";
export type {
  Answer,
  AnswerValue,
  Decision,
  DecisionKind,
  DecisionOptions,
  PlayUse,
  PlayUses,
} from "./decisionTypes.ts";

export type Side = "lio" | "sae";
/** Both sides, in the one order the engine always loops in. */
export const SIDES: readonly Side[] = ["lio", "sae"];

/** The other side: LIO for SAE, SAE for LIO. */
export const otherSide = (side: Side): Side => (side === "lio" ? "sae" : "lio");

export type CardId = string;
export type EraId = string;
export type RulesetId = string;
export type Seed = string;

/**
 * One card's rules (docs/architecture.md, section 4). `ops` is a whole number, 0 or more. `flags`, if
 * given: `removeAfterEvent` makes the card leave the game, for `removed`, once its event happens (turn.ts).
 * The other field there (`text`) is the content schema's, and `scoring` arrives with scoring.
 */
export type CardDef = {
  readonly id: CardId;
  readonly era: EraId;
  readonly ops: number;
  readonly affiliation: Side | "neutral";
  readonly effect: Step[];
  readonly flags?: { readonly removeAfterEvent?: true };
};

/** Card definitions and limits. Passed into apply on every call; never copied into the state. */
export type Ruleset = {
  readonly id: RulesetId;
  /** Every card the game may use, each `id` once. It may hold cards no setup uses yet (a later era's). */
  readonly cards: readonly CardDef[];
  /** `stepBudget`: most stack steps one call may run (default 10,000). */
  readonly limits?: { readonly stepBudget?: number };
};

export type EngineErrorCode =
  | "invalidSeed"
  | "invalidRuleset"
  | "invalidSetup"
  | "seedMismatch"
  | "rulesetMismatch"
  | "unknownDecision"
  | "wrongSide"
  | "illegalAnswer"
  | "gameOver"
  | "notSupported"
  | "stepBudgetExceeded"
  | "invalidProgram"
  | "alreadyAnswered"
  | "unfinishedLog";
export type EngineError = { code: EngineErrorCode; message?: string };
export type Result<T> = { ok: true; value: T } | { ok: false; error: EngineError };

/** Who may see an event: everyone, or one side only. */
export type Visibility = "public" | Side;
/**
 * Who a live view or event list is for: a side or a spectator. Frames and the fuzz suite use only these.
 * Replays also have the omniscient viewer: see ReplayViewer.
 */
export type Viewer = Side | "spectator";
/** Every viewer: the live ones, plus `omniscient` (everything but the secret compartment), only for replays. */
export type ReplayViewer = Viewer | "omniscient";

/** Everyone else's version of a drawn card: who drew, never which card. */
export type CardDrawnHidden = { kind: "cardDrawnHidden"; visibility: "public"; side: Side };
/** A side drew `card`. Only that side sees it; everyone else gets `publicForm`. */
export type CardDrawn = {
  kind: "cardDrawn";
  visibility: Side;
  side: Side;
  card: CardId;
  publicForm: CardDrawnHidden;
};
/**
 * A `marker` step ran: its label, and the value of the variable it names, if any. `lasting` is there
 * only for a lasting marker, whose label is kept in `markers` (PublicState) until the game ends.
 */
export type MarkerEvent = { kind: "marker"; visibility: "public"; label: string; value?: VarValue; lasting?: true };
/** The draw pile ran out while a hand was refilling, so the discard pile's `cards` were shuffled into a new one. */
export type DrawPileReshuffled = { kind: "drawPileReshuffled"; visibility: "public"; cards: number };
/** `side` had no card left for a play it owed and passed it (turn.ts). Public: every view shows hand sizes. */
export type PlayPassed = { kind: "playPassed"; visibility: "public"; side: Side };
/**
 * The two opening cards were revealed (turn.ts, revealOpening): `picks` in the order they resolve, each with the side that
 * picked it. Both are face up in `inPlay` from then on, so the event is public.
 */
export type OpeningRevealed = {
  kind: "openingRevealed";
  visibility: "public";
  picks: [{ card: CardId; by: Side }, { card: CardId; by: Side }];
};
/**
 * `side` played `card` from its hand (turn.ts, play), for its event or its points: a normal play or Hypersonics' extra
 * play. A rival's card is always played for its points, and its event still runs. Opening picks are told by
 * openingRevealed instead. This event marks the start of a play; the trigger hook of the same name (HookId) runs once
 * the play has fully resolved. Public: a played card is face up.
 */
export type CardPlayed = { kind: "cardPlayed"; visibility: "public"; side: Side; card: CardId; as: PlayUse };
/** A new era started: `cardsAdded` of its cards were shuffled into the draw pile. Never which cards. */
export type EraStarted = { kind: "eraStarted"; visibility: "public"; era: EraId; cardsAdded: number };
/**
 * A trigger's life, each told to everyone with the card that set it and its hook: `triggerSet` when a
 * `trigger` step runs, `triggerFired` each time its hook runs its reaction, `triggerEnded` when it
 * expires at the end of its turn. A turnEnd trigger, and a `once` trigger, ends by firing, without
 * `triggerEnded`; a turnEnd trigger whose filter fails at its hook does not fire and is `triggerEnded` then.
 */
type TriggerEventOf<K extends string> = { kind: K; visibility: "public"; source: CardId; hook: HookId };
export type TriggerSet = TriggerEventOf<"triggerSet">;
export type TriggerFired = TriggerEventOf<"triggerFired">;
export type TriggerEnded = TriggerEventOf<"triggerEnded">;
export type TriggerEvent = TriggerSet | TriggerFired | TriggerEnded;
/** An event anyone may see. It never carries a card ID that is hidden from someone, or a deck's order. */
export type PublicEvent =
  | CardDrawnHidden
  | MarkerEvent
  | PointsSpent
  | InfluencePlaced
  | Intervened
  | Realigned
  | EraStarted
  | OpeningRevealed
  | CardPlayed
  | DrawPileReshuffled
  | PlayPassed
  | ContingencyDrawn
  | ContingencyDeckReshuffled
  | ModifierStarted
  | ModifierEnded
  | TriggerEvent
  | HandRevealedHidden
  | CardsDiscarded
  | EscalationEvent
  | ScoreEvent
  | TechRaceAttempted
  | AbilityEvent;
/**
 * What happened, for animation, the game log, sounds and the tutorial. An event visible to one side
 * may carry a `publicForm`: the public event everyone else gets instead (see eventsFor).
 */
export type GameEvent = CardDrawn | HandRevealed | PublicEvent;
export type EventKind = GameEvent["kind"];

export type VarName = string;
/** Both sides' yes/no answers to a simultaneous choice, keyed by side in SIDES order. */
export type BothAnswers = Record<Side, boolean>;
/** Both sides' picked cards from a simultaneous card choice, keyed by side in SIDES order. */
export type BothCards = Record<Side, CardId>;
/**
 * A variable's value: one side's yes/no answer, both sides' answers or picked cards, the current item
 * of a forEach, or the number a contingency draw gave.
 */
export type VarValue = boolean | BothAnswers | BothCards | string | number;
/**
 * True when the yes/no variable `var` holds yes. For a variable holding both sides' answers, `side`
 * names whose answer to read; for one side's answer it is left out. `atLeast`, `atMost` and `equals`
 * test the number bound to `var` (a contingency draw) against the whole number `value`. `has` is true
 * when a lasting marker labelled `marker` has been set in this game, by any card (markers.ts). `playedBy`
 * is true when the running program's recorded `player` (Frame) is `side`; it reads no variable.
 */
export type Condition =
  | { op: "yes"; var: VarName; side?: Side }
  | { op: "atLeast" | "atMost" | "equals"; var: VarName; value: number }
  | { op: "has"; marker: string }
  | { op: "playedBy"; side: Side };
/**
 * One step of an effect program (docs/architecture.md, section 4). More kinds arrive with later tasks.
 * A card choice is only ever both sides at once: the turn's opening pick (turn.ts). Card effects may
 * not hold one (cardChecks.ts): a `choose` in an effect asks yes/no only, and the one other way an effect
 * asks a side to pick cards is a `discardFromHand` with `chosenBy`, to discard them. `spendPoints` is how a play
 * for points spends them (turn.ts): `side` spends them all on one action of the menu (actionMenu.ts), placing influence one
 * placeInfluence decision a time (placing.ts) or realigning one realign decision a time (realign.ts). `drawContingency`
 * draws from `side`'s Contingency deck (an LIO or SAE card may name either deck) and
 * binds the number to `bind`, if given. `side` "player" is the side that played the card: a neutral
 * event's draws, and only theirs, name it (docs/design/contingency-deck.md, cardChecks.ts). A rival's
 * card's draws from its owner's deck come from the World deck instead (contingency.ts, `deckFor`). A "player" draw's
 * `madeFor` names the side whose result or choice it settles, when that is not the player; only a draw made for the
 * player can be redrawn (contingency.ts, `bonusSide`). Only a "player" draw has one (cardChecks.ts).
 * `addToNumber` adds the non-zero whole `amount` (negative subtracts) to the number bound to `var`.
 * `modifier` makes a rule change, `mod`, that lasts for `duration`; its source is the card whose effect runs it.
 * A `spendPoints` `amount` is the printed ops: the opsValue modifiers in force change it when the step runs.
 * `trigger` leaves a reaction, `do`, that runs each time `hook` happens until `duration` ends (triggers.ts):
 * only when its `filter`, if given, holds then, and at most once with `once` (cardPlayed only).
 * A `marker` with `lasting: true` also keeps its label in `markers` (PublicState) until the game ends.
 * `revealHand` shows `side`'s whole hand to the other side, which keeps it in its knowledge (knowledge.ts).
 * `discardFromHand` makes `side` discard `count` (1 or more) cards from its hand, at random (discard.ts), or
 * picked by `chosenBy`: the hand's "owner" or the card's "player", after seeing the hand (discardChoice.ts).
 * `escalate` moves Escalation by the non-zero whole `by`: up, caused by the card's player, or down (escalateStep.ts).
 * A `spendPoints` with `play` is a card played for its points (turn.ts), which may make a tech race attempt
 * (techRace.ts); only the engine sets it, never card data (cardChecks.ts). `cardPoints`, also engine-only, marks
 * every play for points, a rival card's event first or not: the one a ready Unified command adds to (abilities.ts).
 */
export type Step =
  | { op: "choose"; who: Side | "both"; decision: { kind: "yesNo" }; bind: VarName }
  | { op: "choose"; who: "both"; decision: { kind: "chooseCard" }; bind: VarName }
  | { op: "if"; cond: Condition; then: Step[]; else?: Step[] }
  | { op: "forEach"; over: string[]; bind: VarName; do: Step[] }
  | { op: "marker"; label: string; var?: VarName; lasting?: true }
  | { op: "spendPoints"; side: Side; amount: number; play?: true; cardPoints?: true }
  | { op: "drawContingency"; side: Side | "player"; bind?: VarName; madeFor?: Side }
  | { op: "addToNumber"; var: VarName; amount: number }
  | { op: "modifier"; mod: ModifierSpec; duration: Duration }
  | { op: "trigger"; hook: HookId; filter?: TriggerFilter; once?: true; do: Step[]; duration: Duration }
  | { op: "revealHand"; side: Side }
  | { op: "discardFromHand"; side: Side; count: number; chosenBy?: "owner" | "player" }
  | { op: "escalate"; by: number };

export type Binding = { name: VarName; value: VarValue };
/** The block a frame runs, the index of its next step, and the variables bound in it, in binding order. */
type FrameBase = { steps: Step[]; next: number; vars: Binding[] };
/**
 * One running block on the resolution stack: a program, an `if` branch, or a `forEach` body with its
 * items and the index of the current one. Frames are public: they never hold hidden data. A program run
 * for a card's effect or play records that card as `source`; the blocks inside it read their program's.
 * A program no card started (a turn's opening pick) has none. A card's event also records `player`, the
 * side that picked or played the card (turn.ts), whose deck a neutral event's "player" draws use. When
 * that card is the rival's, `worldFor` is its owner: draws naming the owner's deck use the World deck.
 */
export type Frame =
  | (FrameBase & { kind: "program"; source?: CardId; player?: Side; worldFor?: Side })
  | (FrameBase & { kind: "if" })
  | (FrameBase & { kind: "forEach"; bind: VarName; items: string[]; index: number });

export type GameStatus = { kind: "active" } | { kind: "over"; winner: Side | null; reason: string };

/** Visible to everyone. */
export type PublicState = {
  /** The current turn: 1 in the first, up by one as each new turn starts. */
  turn: number;
  /** How many turns the game lasts, and how many plays each side makes per turn (from the setup). */
  turns: number;
  playsPerTurn: number;
  /** How many cards each hand is refilled to at the start of each turn (from the setup). */
  handSize: number;
  /** Plays made this turn after the opening cards, both sides together. LIO plays when it is even. */
  playsMade: number;
  /**
   * Cards whose effects have not finished: the revealed opening cards, in resolution order, or the
   * card being played. A card goes to the discard pile, or `removed`, once everything it triggered has finished.
   */
  inPlay: CardId[];
  /**
   * Who picked or played each card in `inPlay`, in the same order, when its event runs (a rival's card played
   * for its points included); null for a card played for points with no event. So it tells whether a
   * removeAfterEvent card leaves the game.
   */
  inPlayBy: (Side | null)[];
  discard: CardId[];
  /** Cards that left the game for good, in the order they left: removeAfterEvent cards whose event happened. */
  removed: CardId[];
  /** Open decisions, in SIDES order. */
  pending: Decision[];
  /** The resolution stack, bottom first. A paused program waits on the top frame's `choose`. */
  stack: Frame[];
  status: GameStatus;
  /** The Contingency decks (each side's and the World deck), drawn instead of rolling a die. The order is secret. */
  contingency: Record<DeckId, ContingencyDeck>;
  /** The rule changes in force, in the order they were made (modifiers.ts). */
  modifiers: ActiveModifier[];
  /** The triggers waiting for their hooks, in the order they were set (triggers.ts). */
  triggers: ActiveTrigger[];
  /** False at every turn start; true once this turn's turnEnd hook has fired, while its reactions finish. */
  turnEndFired: boolean;
  /** The lasting markers' labels, in the order first set, each once. Never removed (markers.ts). */
  markers: string[];
  /** The fixed map, when the setup gave one (mapTypes.ts). Never the starting influence. */
  map?: GameMap;
  /** Each country's live influence, one entry per country in the map's order; present exactly when `map` is. */
  influence?: InfluenceEntry[];
  /** The Escalation track, a whole number from 0 to 6 (escalation.ts); present exactly when `map` is. */
  escalation?: number;
  /** The score track, a whole number from -end (LIO's end) to +end (SAE's); present exactly when `map.scoring` is. */
  score?: number;
  /** The current era's name, whose battleground list counts (battlegrounds.ts); present exactly when `map` is. */
  era?: EraId;
  /** The tech race (techRace.ts); present exactly when `map.techRace` is. */
  techRace?: TechRaceState;
  /** Each side's special ability and its use this turn (abilities.ts); present exactly when the setup names them. */
  abilities?: Record<Side, AbilityState>;
};
/** A side's answer to its decision in a simultaneous group, kept secret until the other side's is in. */
export type UnrevealedPick = { group: string; decisionId: string; value: AnswerValue };
/**
 * Visible to one side only: its hand, its own unrevealed picks, and its knowledge: the rival's cards it has
 * been shown that are still in the rival's hand, in the order first shown, each once (knowledge.ts).
 */
export type PrivateState = { hand: CardId[]; picks: UnrevealedPick[]; knowledge: CardId[] };
/**
 * Visible to the host only. `eras`: the eras still to enter, in the setup's order. `contingency`: the
 * order of the cards left in each Contingency deck, top card first.
 */
export type SecretState = { rng: RngState; deck: CardId[]; eras: EraEntry[]; contingency: Record<DeckId, number[]> };
export type MetaState = { ruleset: RulesetId; seedHash: string; seq: number };

export type GameState = {
  public: PublicState;
  private: Record<Side, PrivateState>;
  secret: SecretState;
  meta: MetaState;
};

export type { HiddenCounts, HiddenPart, OmniscientView, PlayerView, PublicMeta } from "./viewTypes.ts";
