// How a prompt draws its question and its choices (decisionPrompts.tsx), and where (L6, #486; #770;
// docs/design/screen-layout.md). The question goes in the thin banner under the status strip. A choice that belongs
// to cards in the hand, such as playing a card or discarding it, goes on the lifted card in the hand strip; one about
// the card in play, such as the action its points go to, goes on that card, open above the strip (#775). A choice
// that names a country (L7, #487) is tapped on the map. The rest are buttons above the hand strip. The prompt is
// drawn once per place, and each place shows only its own part; left out, everything is drawn in one place.
import type { AnswerValue, CardId, CountryId, Decision } from "@terminal-dusk/engine";

/**
 * Where a prompt is drawn: "thin" is the thin banner (the question, and where to answer it), "banner" is the
 * decision's own region (the choices that belong to no card in the hand and name no country), `{ card }` is that card
 * lifted from the hand strip (only the choices that use it). Left out: everything in one place.
 */
export type PromptPlace = "thin" | "banner" | { readonly card: CardId };

/**
 * A choice's button text and the answer it sends; `cards` are the cards in the hand it uses, if any, and `country`
 * the country it names, if any (countryChoices.ts). `disabled`: shown but not tappable, because the tutorial's step
 * does not allow that answer (#641).
 */
export type Choice = {
  text: string;
  /** The shorter text when the choice is drawn on its own card, which already names it: "Play the event" (#775). */
  onCard?: string;
  value: AnswerValue;
  cards?: readonly CardId[];
  /** On the card in play, which is open already, so the banner does not ask to tap a card for it (#775). */
  inPlay?: true;
  country?: CountryId;
  disabled?: true;
  /** Given: tapping the choice sends nothing and calls this instead, a step on the screen such as "Intervene", after
   *  which the countries glow (#775). `value` is then only a sample of where it leads. */
  step?: () => void;
};

/** Whether `choice` can be tapped: not marked disabled, and its answer not refused by `allows` when one is given. */
export const canTap = (choice: Choice, allows?: (value: AnswerValue) => boolean): boolean =>
  choice.disabled !== true && (choice.step !== undefined || allows?.(choice.value) !== false);

/** The smallest tap target (.claude/rules/app.md). */
export const BUTTON_STYLE = { minHeight: 44, minWidth: 44 } as const;

/** The hint under the question when the choices are on a card in the hand strip (the card in play opens by itself). */
export const TAP_A_CARD = "Tap a card to see what you can do with it.";

/** The hint after the question when the choices are countries, which glow on the map (L7, #487). */
export const TAP_A_COUNTRY = "Tap a glowing country on the map.";

/** The question's id, from the decision's id (no useId: tests call prompts as plain functions). */
const questionIdOf = (decision: Decision): string => `decision-${decision.id}-question`;

type Allows = ((value: AnswerValue) => boolean) | undefined;

function ChoiceButtons({
  choices,
  onAnswer,
  allows,
  onCard = false,
}: Readonly<{ choices: Choice[]; onAnswer: (value: AnswerValue) => void; allows?: Allows; onCard?: boolean }>) {
  return (
    <div>
      {choices.map((choice) => (
        <button
          key={choice.text}
          type="button"
          style={BUTTON_STYLE}
          disabled={!canTap(choice, allows)}
          onClick={() => (choice.step ? choice.step() : onAnswer(choice.value))}
        >
          {onCard ? (choice.onCard ?? choice.text) : choice.text}
        </button>
      ))}
    </div>
  );
}

/**
 * The choices as a list of button texts and the answers they send, in a group named by its question. A read-only
 * prompt (no `onAnswer`) lists every choice as text in one place, wherever it is drawn: there is nothing to tap.
 */
export function Choices({
  decision,
  question,
  choices,
  onAnswer,
  place,
  allows,
}: Readonly<{
  decision: Decision;
  question: string;
  choices: Choice[];
  onAnswer?: ((value: AnswerValue) => void) | undefined;
  place?: PromptPlace | undefined;
  /** Given: a choice whose answer it refuses is drawn disabled (the tutorial, #641). */
  allows?: Allows;
}>) {
  const questionId = questionIdOf(decision);
  if (onAnswer && typeof place === "object") {
    const own = choices.filter((choice) => choice.cards?.includes(place.card) === true);
    if (own.length === 0) return null;
    // Named by the question in the thin banner, so the question's words are on the screen once.
    return (
      <section role="group" aria-labelledby={questionId} className="lifted-choices">
        <ChoiceButtons choices={own} onAnswer={onAnswer} allows={allows} onCard />
      </section>
    );
  }
  if (typeof place === "object") return null;
  if (onAnswer && place === "thin") {
    return (
      <p className="decision-question">
        <span id={questionId}>{question}</span>
        {choices.some((choice) => choice.cards !== undefined && choice.inPlay !== true) && (
          <span className="decision-hint">{` — ${TAP_A_CARD}`}</span>
        )}
        {choices.some((choice) => choice.country !== undefined) && (
          <span className="decision-hint">{` — ${TAP_A_COUNTRY}`}</span>
        )}
      </p>
    );
  }
  if (onAnswer && place === "banner") {
    const own = choices.filter((choice) => choice.cards === undefined && choice.country === undefined);
    if (own.length === 0) return null;
    return (
      <section role="group" aria-labelledby={questionId} className="decision-answers">
        <ChoiceButtons choices={own} onAnswer={onAnswer} allows={allows} />
      </section>
    );
  }
  return (
    <section role="group" aria-labelledby={questionId}>
      <p id={questionId}>{question}</p>
      {onAnswer ? (
        <ChoiceButtons choices={choices} onAnswer={onAnswer} allows={allows} />
      ) : (
        <ul>
          {choices.map((choice) => (
            <li key={choice.text}>{choice.text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
