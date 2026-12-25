// The prompts about cards: yes/no, the lead card, plays, event order and discards (split from decisionPrompts.tsx).
import type { CardId } from "@terminal-dusk/engine";
import { SIDE_NAME } from "./displayText.ts";
import { playChoices } from "./playChoices.ts";
import { RivalDiscard } from "./rivalDiscard.tsx";
import { answerLines } from "./answerLines.ts";
import { Choices, onPlayed } from "./promptChoices.tsx";
import type { Choice } from "./promptChoices.tsx";
import { askingCard } from "./promptTypes.ts";
import type { PromptProps } from "./promptTypes.ts";

/** "<side>, <card name>: <question>" when the asking card has a question; "<side>: yes or no?" otherwise. */
function yesNoText({ decision, label, stack, question }: Readonly<PromptProps>): string {
  const card = askingCard(stack);
  const asked = card === undefined ? undefined : question(card, decision.side);
  return card === undefined || asked === undefined
    ? `${SIDE_NAME[decision.side]}: yes or no?`
    : `${SIDE_NAME[decision.side]}, ${label(card)}: ${asked}`;
}

/** The note on a yes/no that both sides answer at once (a simultaneous group): the rival is choosing too, in secret
 *  (playtest round 1, 19 Dec 2026: the tester saw only its own question). */
export function bothChooseNote(decision: PromptProps["decision"]): string | undefined {
  if (decision.simultaneousGroup === undefined) return undefined;
  const rival = SIDE_NAME[decision.side === "lio" ? "sae" : "lio"];
  return `${rival} answers at the same time, in secret.`;
}

/** The yes/no card's two halves: Yes and No, each with the card's own line for it when its rules text has one. */
export function YesNoPrompt(props: Readonly<PromptProps>) {
  const card = askingCard(props.stack);
  const now = props.modifiers && {
    modifiers: props.modifiers,
    together: props.decision.simultaneousGroup !== undefined,
  };
  const lines = answerLines(card, props.decision.side, card === undefined ? undefined : props.rules?.(card), now);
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
      note={bothChooseNote(props.decision)}
    />
  );
}

/** The secret lead card pick: every card in the hand. */
export function ChooseCardPrompt({
  decision,
  hand,
  label,
  onAnswer,
  place,
  unavailable,
  asking,
}: Readonly<PromptProps>) {
  const choices: Choice[] = hand.map((card) => ({
    text: label(card),
    onCard: "Choose this card",
    value: { kind: "chooseCard", card },
    cards: [card],
  }));
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: pick a lead card`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      asking={asking}
    />
  );
}

/** A play: every card in the hand, with the uses the decision allows for that card's kind. */
export function PlayCardAsPrompt(props: Readonly<PromptProps>) {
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
export function ExtraPlayPrompt(props: Readonly<PromptProps>) {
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

/** When a rival card's event happens, chosen on the card in play: "Event first" or "Points first" (#775). */
export function RivalEventOrderPrompt({
  decision,
  played,
  onAnswer,
  place,
  unavailable,
  asking,
}: Readonly<PromptProps>) {
  const choices: Choice[] = [
    { text: "Event first", value: { kind: "rivalEventOrder", event: "before" }, ...onPlayed(played) },
    { text: "Points first", value: { kind: "rivalEventOrder", event: "after" }, ...onPlayed(played) },
  ];
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: rival's event before or after your points? After, a tech race cancels it.`}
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
export function DiscardCardsPrompt({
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
