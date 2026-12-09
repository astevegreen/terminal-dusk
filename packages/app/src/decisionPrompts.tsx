// One prompt component per DecisionKind. A new kind without an entry here fails the type check (hard rule 9).
// The prompts only list what a decision asks. They do not work out what is legal: an illegal pick is
// refused by the transport and the screen shows the refusal (.claude/rules/app.md, no rules logic).
// The play prompt sorts each card into own, rival or neutral by its affiliation and the deciding side (the same
// sort as whoseCard in the engine's decisions.ts), then takes the uses allowed for that kind from the decision.
import type {
  AnswerValue,
  CardId,
  Decision,
  PointsAction,
  DecisionKind,
  Frame as StackFrame,
  Side,
} from "@terminal-dusk/engine";
import type { Unavailable } from "@terminal-dusk/host";
import type { ComponentType, ReactNode } from "react";
import { countryChoices } from "./countryChoices.ts";
import type { CountryName } from "./countryChoices.ts";
import { SIDE_NAME } from "./displayText.ts";
import type { CardPoints, CardRules } from "./displayText.ts";
import { playChoices } from "./playChoices.ts";
import { RivalDiscard } from "./rivalDiscard.tsx";
import { answerLines } from "./answerLines.ts";
import { Choices, canTap, whyNot } from "./promptChoices.tsx";
import type { Choice, PromptPlace } from "./promptChoices.tsx";

export type { PromptPlace } from "./promptChoices.tsx";

/** A card's yes/no question, from its rules text, or undefined when it has none. Display data only. */
export type CardQuestion = (card: CardId) => string | undefined;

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
  /** A card's points as its label gives them, for "Spend 3 points" (#775); left out, "Spend the points". Display data. */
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
};
export type PromptComponent = ComponentType<PromptProps>;

/** The card whose effect is running: the source of the nearest program frame from the top, if it has one. */
export function askingCard(stack: readonly StackFrame[]): CardId | undefined {
  const program = stack.findLast((frame) => frame.kind === "program");
  return program?.kind === "program" ? program.source : undefined;
}

/** "<side>, <card name>: <question>" when the asking card has a question; "<side>: yes or no?" otherwise. */
function yesNoText({ decision, label, stack, question }: Readonly<PromptProps>): string {
  const card = askingCard(stack);
  const asked = card === undefined ? undefined : question(card);
  return card === undefined || asked === undefined
    ? `${SIDE_NAME[decision.side]}: yes or no?`
    : `${SIDE_NAME[decision.side]}, ${label(card)}: ${asked}`;
}

/** The yes/no card's two halves: Yes and No, each with the card's own line for it when its rules text has one. */
function YesNoPrompt(props: Readonly<PromptProps>) {
  const card = askingCard(props.stack);
  const lines = answerLines(card, props.decision.side, card === undefined ? undefined : props.rules?.(card));
  const choices: Choice[] = [
    { text: "Yes", half: "yes", ...(lines && { line: lines.yes }), value: { kind: "yesNo", yes: true } },
    { text: "No", half: "no", ...(lines && { line: lines.no }), value: { kind: "yesNo", yes: false } },
  ];
  return (
    <Choices
      decision={props.decision}
      question={yesNoText(props)}
      choices={choices}
      onAnswer={props.onAnswer}
      place={props.place}
      unavailable={props.unavailable}
      asking={props.asking}
    />
  );
}

/** The secret opening card pick: every card in the hand. */
function ChooseCardPrompt({ decision, hand, label, onAnswer, place, unavailable, asking }: Readonly<PromptProps>) {
  const choices: Choice[] = hand.map((card) => ({
    text: label(card),
    onCard: "Choose this card",
    value: { kind: "chooseCard", card },
    cards: [card],
  }));
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: pick an opening card`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

/** A play: every card in the hand, with the uses the decision allows for that card's kind. */
function PlayCardAsPrompt(props: Readonly<PromptProps>) {
  return (
    <Choices
      decision={props.decision}
      question={`${SIDE_NAME[props.decision.side]}: play a card for its event or its points`}
      choices={playChoices(props)}
      onAnswer={props.onAnswer}
      place={props.place}
      unavailable={props.unavailable}
      asking={props.asking}
    />
  );
}

/** Hypersonics' extra play at the end of the turn: a play as above, or passing. */
function ExtraPlayPrompt(props: Readonly<PromptProps>) {
  const choices: Choice[] = [...playChoices(props), { text: "Pass", value: { kind: "pass" } }];
  return (
    <Choices
      decision={props.decision}
      question={`${SIDE_NAME[props.decision.side]}: ${props.extraPlayStep ?? "Hypersonics"} extra play, or pass`}
      choices={choices}
      onAnswer={props.onAnswer}
      place={props.place}
      unavailable={props.unavailable}
      asking={props.asking}
    />
  );
}

/** The choices about the card in play go on it, when it is shown (#775); otherwise above the hand. */
const onPlayed = (played: CardId | undefined): Pick<Choice, "cards" | "inPlay"> =>
  played === undefined ? {} : { cards: [played], inPlay: true };

/** When a rival card's event happens, chosen on the card in play: "Event first" or "Points first" (#775). */
function RivalEventOrderPrompt({ decision, played, onAnswer, place, unavailable, asking }: Readonly<PromptProps>) {
  const choices: Choice[] = [
    { text: "Event first", value: { kind: "rivalEventOrder", event: "before" }, ...onPlayed(played) },
    { text: "Points first", value: { kind: "rivalEventOrder", event: "after" }, ...onPlayed(played) },
  ];
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: the rival's event happens before or after your points?`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

/** "A", "A and B", "A, B and C". */
const andList = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Every set of `count` cards from `cards`, each in the list's order, the sets in order of position. */
function setsOf(cards: readonly CardId[], count: number): CardId[][] {
  if (count <= 0) return [[]];
  return cards.flatMap((card, i) => setsOf(cards.slice(i + 1), count - 1).map((rest) => [card, ...rest]));
}

/**
 * A discard pick: one choice per set of `count` cards, from the viewer's hand ("hand") or the rival's cards it
 * has been shown ("rivalHand"), labelled with the card names.
 */
function DiscardCardsPrompt({
  decision,
  hand,
  known,
  label,
  onAnswer,
  place,
  unavailable,
  asking,
}: Readonly<PromptProps>) {
  const options = decision.options;
  const from = "from" in options ? options.from : "hand";
  const count = "count" in options ? options.count : 0;
  const cards = from === "rivalHand" ? known : hand;
  // From the hand, each set goes on the lifted card of every card in it; the rival's cards are not in the strip.
  // On its card, a set of one says "Discard this card"; a larger set names its cards, "Discard A and B" (#775).
  const choices: Choice[] = setsOf(cards, count).map((set) => ({
    text: `Discard ${andList(set.map(label))}`,
    ...(from === "hand" ? { cards: set, ...(set.length === 1 ? { onCard: "Discard this card" } : {}) } : {}),
    value: { kind: "discardCards", cards: set },
  }));
  const whose = from === "rivalHand" ? "the rival's hand" : "your hand";
  const question = `${SIDE_NAME[decision.side]}: discard ${count} card${count === 1 ? "" : "s"} from ${whose}`;
  // From the rival's shown hand, the cards are chips on the decision card (#776), whatever number of sets there are.
  if (from === "rivalHand" && place === "banner" && onAnswer) {
    return (
      <RivalDiscard
        decision={decision}
        question={question}
        count={count}
        cards={known}
        label={label}
        onAnswer={onAnswer}
        unavailable={unavailable}
        asking={asking}
      />
    );
  }
  return (
    <Choices
      decision={decision}
      question={question}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

/**
 * A placing (R16a): one choice per country the decision lists, in its order, with the points left in the
 * question. A country the side cannot afford now is refused by the transport, like any illegal pick.
 */
function PlaceInfluencePrompt({ decision, country, onAnswer, place, unavailable, asking }: Readonly<PromptProps>) {
  const options = decision.options;
  const points = "points" in options ? options.points : 0;
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: place 1 influence (${points} point${points === 1 ? "" : "s"} left)`}
      choices={countryChoices(decision, country)}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

const ACTION_TEXT: Record<Exclude<PointsAction, "intervene">, string> = {
  place: "Place influence",
  realign: "Realign",
  techRace: "Tech race",
  pass: "Leave the points unspent",
};

/** A button that cannot be tapped, with its reason when there is one. */
const unavailableButton = (why: string | null): Pick<Choice, "disabled" | "why"> =>
  why === null ? { disabled: true } : { disabled: true, why };

/**
 * An intervention on the action menu. With no card in play shown, one choice per country the decision lists for it,
 * tapped on the map. With the card in play (#775), one "Intervene" button on it that sends nothing: the countries
 * count as choices, and glow, only once it is tapped, and the one answer goes with the country tapped then. It is
 * greyed out only when every one of those countries is refused, with the first one's reason (#916).
 */
function interveneChoices({ decision, country, played, intervene, unavailable }: Readonly<PromptProps>): Choice[] {
  const countries = countryChoices(decision, country);
  const sample = countries[0];
  if (played === undefined || sample === undefined) return countries;
  const button: Choice = {
    text: "Intervene",
    value: sample.value,
    ...onPlayed(played),
    step: () => intervene?.set(true),
    ...(countries.some((c) => canTap(c, unavailable)) ? {} : unavailableButton(whyNot(sample, unavailable))),
  };
  return intervene?.on === true ? [button, ...countries] : [button];
}

/**
 * The action menu (R16b, R16c): all the points go to one action. One choice per action the decision lists, in its
 * order, named for what it does (#775), on the card in play when it is shown; an intervention as above.
 */
function ChooseActionPrompt(props: Readonly<PromptProps>) {
  const { decision, played, onAnswer, place, unavailable, asking } = props;
  const options = decision.options;
  const points = "actions" in options ? options.points : 0;
  const actions = "actions" in options ? options.actions : [];
  const choices: Choice[] = actions.flatMap((action): Choice[] =>
    action === "intervene"
      ? interveneChoices(props)
      : [{ text: ACTION_TEXT[action], value: { kind: "chooseAction", action }, ...onPlayed(played) }],
  );
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: spend all ${points} point${points === 1 ? "" : "s"} on one action`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

/**
 * A realignment attempt (R16c): one choice per country the decision lists, then a choice to stop (the attempts
 * left unmade), with the attempts left in the question.
 */
function RealignPrompt({ decision, country, onAnswer, place, unavailable, asking }: Readonly<PromptProps>) {
  const options = decision.options;
  const attempts = "attempts" in options ? options.attempts : 0;
  const choices: Choice[] = [
    ...countryChoices(decision, country),
    { text: "Stop realigning", value: { kind: "realign", country: null } },
  ];
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: realign (${attempts} attempt${attempts === 1 ? "" : "s"} left)`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

export const decisionPrompts: Record<DecisionKind, PromptComponent> = {
  yesNo: YesNoPrompt,
  chooseCard: ChooseCardPrompt,
  playCardAs: PlayCardAsPrompt,
  rivalEventOrder: RivalEventOrderPrompt,
  discardCards: DiscardCardsPrompt,
  placeInfluence: PlaceInfluencePrompt,
  chooseAction: ChooseActionPrompt,
  realign: RealignPrompt,
  extraPlay: ExtraPlayPrompt,
};
