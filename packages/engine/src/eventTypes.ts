// The events the engine emits (docs/architecture.md): what happened, for animation, the game log, sounds and the
// tutorial. Each one says who may see it; the per-feature events live in their own *Types.ts files.
import type { ContingencyDeckReshuffled, ContingencyDrawn } from "./contingencyTypes.ts";
import type { AbilityEvent } from "./abilityTypes.ts";
import type { EraEventStarted } from "./eraEventTypes.ts";
import type { EscalationEvent } from "./escalationTypes.ts";
import type { ScoreEvent } from "./scoringTypes.ts";
import type { TechRaceAttempted } from "./techRaceTypes.ts";
import type { CredibilityExcused, CredibilityGap } from "./credibilityTypes.ts";
import type { HookId, ModifierEnded, ModifierStarted } from "./lastingTypes.ts";
import type { CardsDiscarded, HandRevealed, HandRevealedHidden } from "./knowledgeTypes.ts";
import type { InfluenceChanged } from "./influenceTypes.ts";
import type { InfluencePlaced, Intervened, PointsSpent } from "./placingTypes.ts";
import type { Realigned } from "./realignTypes.ts";
import type { OpeningBid, OpeningOrderChosen } from "./openingTypes.ts";
import type { PlayUse } from "./decisionTypes.ts";
import type { CardId, EraId, Side, VarValue } from "./types.ts";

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
 * `side` played `card` from its hand (play.ts, play), for its event or its points: a normal play or Hypersonics' extra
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
  | InfluenceChanged
  | Intervened
  | Realigned
  | EraStarted
  | EraEventStarted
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
  | CredibilityGap
  | CredibilityExcused
  | AbilityEvent
  | OpeningBid
  | OpeningOrderChosen;
/**
 * What happened, for animation, the game log, sounds and the tutorial. An event visible to one side
 * may carry a `publicForm`: the public event everyone else gets instead (see eventsFor).
 */
export type GameEvent = CardDrawn | HandRevealed | PublicEvent;
export type EventKind = GameEvent["kind"];
