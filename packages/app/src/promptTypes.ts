// The shared types of the decision prompts (decisionPrompts.tsx), and the one helper that reads the stack.
import type { AnswerValue, CardId, Decision, PublicState, Frame as StackFrame, Side } from "@terminal-dusk/engine";
import type { NoteOf, Unavailable } from "@terminal-dusk/host";
import type { ComponentType, ReactNode } from "react";
import type { CountryName } from "./countryChoices.ts";
import type { CardPoints, CardRules } from "./displayText.ts";
import type { PromptPlace } from "./promptChoices.tsx";

export type { PromptPlace } from "./promptChoices.tsx";

/**
 * The yes/no question a card asks `side`, from its rules text, or undefined when it has none. A card may ask each side
 * its own (#1106). Display data only.
 */
export type CardQuestion = (card: CardId, side: Side) => string | undefined;

/** Whose card it is ("lio", "sae" or "neutral"), or undefined for an unknown card. Display data only. */
export type CardAffiliation = (card: CardId) => Side | "neutral" | undefined;

export type PromptProps = {
  decision: Decision;
  /** The viewer's hand, card ids from its frame (empty for a spectator). */
  hand: CardId[];
  /** The rival's cards the viewer has been shown: its knowledge, from its frame (empty for a spectator or a replay). */
  known: CardId[];
  /** A card's display name. Display data only. */
  label: (card: CardId) => string;
  /** A country's name, from the frame's public map (countryChoices.ts), so no choice shows a country's id. */
  country: CountryName;
  /** A card's affiliation, to offer each card only the plays its kind allows. Display data only. */
  affiliation: CardAffiliation;
  /** The public resolution stack from the frame, bottom first: it shows which card's effect is asking. */
  stack: readonly StackFrame[];
  question: CardQuestion;
  /** A card's points as its label gives them, for "Play for 3 points" (#775); left out, "Play for its points". Display data. */
  points?: CardPoints | undefined;
  /**
   * The card in play (the front of the public inPlay list), when this screen shows it open: the decisions that follow
   * its play (rivalEventOrder, chooseAction) draw their choices on it, not above the hand (#775).
   */
  played?: CardId | undefined;
  /**
   * The card in play's "Intervene" step (#775): given, the action menu offers one "Intervene" button that sends
   * nothing and sets `on`, and only then do its countries count as choices. Left out, while `played` is given, the
   * menu draws the button with no step behind it (its question in the thin banner), so no country glows yet.
   */
  intervene?: { on: boolean; set: (on: boolean) => void } | undefined;
  /** The name of the tech race step that gives the extra play, from the frame's track (game/techRace.ts). Display data. */
  extraPlayStep?: string | undefined;
  /** The Contingency decks as the frame's public state shows them: the opening's bid lists its own deck's numbers (#1073). */
  contingency?: PublicState["contingency"] | undefined;
  /** The modifiers in force, from the frame's public state: a yes/no card's lines say what its spends are worth now. */
  modifiers?: PublicState["modifiers"] | undefined;
  /** The opening while it runs, from the frame's public state: its placing prompt says who placed first (#1086). */
  opening?: PublicState["opening"] | undefined;
  /** A card's rules text, to take a yes/no card's "If yes" and "if no" lines from (yesNoLines.ts, #776). Display data. */
  rules?: CardRules | undefined;
  /** The card that asks, as a button that opens it whole, drawn on the decision card (game/askingCard.tsx, #776). */
  asking?: ReactNode;
  /** Present: the prompt shows a button per choice. Absent: it is read-only, with the choices as text. */
  onAnswer?: (value: AnswerValue) => void;
  /** Where this drawing of the prompt is (promptChoices.tsx); left out, every choice is drawn here. */
  place?: PromptPlace | undefined;
  /**
   * Left out: every choice can be tapped. Given: a choice whose answer it gives a reason for is drawn unavailable, with
   * that reason, so the player sees it and why but cannot send it: the tutorial's coach (#641) or the rules (#916).
   */
  unavailable?: Unavailable | undefined;
  /** What a country choice costs or needs: marked on the map (game/choiceReasons.ts), explained in the thin banner. */
  noteOf?: NoteOf | undefined;
};
export type PromptComponent = ComponentType<PromptProps>;

/** The card whose effect is running: the source of the nearest program frame from the top, if it has one. */
export function askingCard(stack: readonly StackFrame[]): CardId | undefined {
  const program = stack.findLast((frame) => frame.kind === "program");
  return program?.kind === "program" ? program.source : undefined;
}
