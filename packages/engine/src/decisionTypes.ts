// The types of pending decisions and their answers (hard rule 4: every wait for a player is a Decision). Split out
// of types.ts, which re-exports them, so index.ts exports the same names.
import type { CountryId } from "./mapTypes.ts";
import type { ActionAnswer, ActionOptions, PlaceOptions } from "./placingTypes.ts";
import type { BidOptions } from "./openingTypes.ts";
import type { RealignOptions } from "./realignTypes.ts";
import type { CardId, Side } from "./types.ts";

/**
 * `chooseCard`: both sides secretly pick their opening card for the turn (one at a time under Quantum
 * Computing, the rival first, turn.ts). `playCardAs`: one side plays a
 * card from its hand for its event or its points. `rivalEventOrder`: having played a rival's card for
 * its points, that side says whether the card's event happens before or after the points. `discardCards`: a
 * side picks the cards a discardFromHand step discards, from its own hand or the rival's (discardChoice.ts).
 * `placeInfluence`: a side spending points places one influence in a country (placing.ts). `chooseAction`: a
 * side spending points picks the one action they all go to: placing, an intervention (intervening.ts) or
 * realigning (actionMenu.ts). `realign`: a side picks the country of its next realignment attempt (realign.ts).
 * `extraPlay`: the side holding Hypersonics makes one more play at the end of the turn, or passes (turn.ts).
 * `bidContingency`: before turn 1, both sides secretly bid a number from their own Contingency deck (opening.ts).
 * `openingOrder`: the bid's winner chooses whether it places its opening influence first or second (#1097); the
 * opening's placements that follow are placeInfluence decisions.
 */
export type DecisionKind =
  | "yesNo"
  | "chooseCard"
  | "playCardAs"
  | "rivalEventOrder"
  | "discardCards"
  | "placeInfluence"
  | "chooseAction"
  | "realign"
  | "extraPlay"
  | "bidContingency"
  | "openingOrder";
/** What a played card is used for: its event, or its action points. */
export type PlayUse = "event" | "points";
/** The uses a play allows, by whose card it is: the player's own, the rival's, or neutral. */
export type PlayUses = { own: PlayUse[]; rival: PlayUse[]; neutral: PlayUse[] };
/**
 * Declarative description of what is legal. Never lists hidden data such as card IDs from a hand. A
 * yes/no, a rivalEventOrder or an openingOrder has none; the opening pick says "any card from your hand", neutral ones
 * too; a play says "a card from your hand" and the uses each kind of card allows; a discard pick says whose
 * hand, the picker's own or the rival's, and how many cards; a placing says the points left and the countries;
 * an action choice says the points, the actions and the countries open to an intervention; a realignment the
 * attempts left and the target countries.
 */
export type DecisionOptions =
  | Record<string, never>
  | { from: "hand" }
  | { from: "hand"; uses: PlayUses }
  | { from: "hand" | "rivalHand"; count: number }
  | PlaceOptions
  | ActionOptions
  | RealignOptions
  | BidOptions;
export type Decision = {
  /** Unique within the game; answers quote it. */
  id: string;
  /** Who must answer. */
  side: Side;
  kind: DecisionKind;
  options: DecisionOptions;
  /**
   * Set when both sides answer at once and in secret: the group both decisions share. Each answer
   * stays in the answering side's private compartment until the other side's is in.
   */
  simultaneousGroup?: string;
};

export type AnswerValue =
  | { kind: "yesNo"; yes: boolean }
  | { kind: "chooseCard"; card: CardId }
  | { kind: "playCardAs"; card: CardId; as: PlayUse }
  | { kind: "rivalEventOrder"; event: "before" | "after" }
  | { kind: "discardCards"; cards: CardId[] }
  | { kind: "placeInfluence"; country: CountryId }
  | ActionAnswer
  /** `country` null: stop realigning, leaving the attempts left unmade. */
  | { kind: "realign"; country: CountryId | null }
  /** Hypersonics' extra play not made. */
  | { kind: "pass" }
  /** The opening's bid: one number left in the side's own Contingency deck. */
  | { kind: "bidContingency"; value: number }
  /** The opening's order (#1097): the bid's winner places its opening influence first or second. */
  | { kind: "openingOrder"; place: "first" | "second" };
/**
 * A timeout naming "both" is a draw: a simultaneous pick missed by both sides, or, with `covered`, the host's word
 * that it played for that side this turn (deadline rule "defaultAnswer") and the other side is now late too, or,
 * with `stuck`, the host's word that it could not answer for that late side under "defaultAnswer" (#629).
 * `standIn` on a decision's answer is the host's word that it made the answer for a late side under "defaultAnswer";
 * after the opening that side is excused from Credibility for the turn (#1140). `coached` is the host's word that
 * the tutorial's coach left that side no intervention to choose at this answer, so a target open then does not count
 * as a chance it passed up (credibilityTurn.ts). Only the host sets either: a player's answer is built field by field
 * (hostSubmit.ts).
 */
export type Answer =
  | { decisionId: string; side: Side; value: AnswerValue; standIn?: true; coached?: true }
  | { system: "timeout"; side: Side }
  | { system: "timeout"; side: "both"; covered?: Side; stuck?: Side }
  | { system: "resign" | "adjudicate"; side: Side };
