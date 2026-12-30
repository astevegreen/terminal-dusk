// How a prompt draws its question and its choices (decisionPrompts.tsx), and where (L6, #486; #770;
// docs/design/screen-layout.md). The question goes in the thin banner under the status strip. A choice that belongs
// to cards in the hand, such as playing a card or discarding it, goes on the lifted card in the hand strip; one about
// the card in play, such as the action its points go to, goes on that card, open above the strip (#775). A choice
// that names a country (L7, #487) is tapped on the map. The rest are buttons above the hand strip. The prompt is
// drawn once per place, and each place shows only its own part; left out, everything is drawn in one place.
import type { AnswerValue, CardId, CountryId, Decision } from "@terminal-dusk/engine";
import type { ChoiceNote, NoteOf, Unavailable } from "@terminal-dusk/host";
import { createContext, memo, useContext } from "react";
import type { ReactNode } from "react";
import { useScreenFlags } from "./screenFlags.tsx";

/**
 * Where a prompt is drawn: "thin" is the thin banner (the question, and where to answer it), "banner" is the
 * decision's own region (the choices that belong to no card in the hand and name no country), `{ card }` is that card
 * lifted from the hand strip (only the choices that use it). Left out: everything in one place.
 */
export type PromptPlace = "thin" | "banner" | { readonly card: CardId };

/**
 * A choice's button text and the answer it sends; `cards` are the cards in the hand it uses, if any, and `country`
 * the country it names, if any (countryChoices.ts). `disabled`: shown but not tappable, because the tutorial's step
 * does not allow that answer (#641) or the rules refuse it now; `why` says why in one short line, from the host (#916).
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
  /** Why the choice cannot be sent, from the host (#916): shown beside it, and read with it. */
  why?: string;
  /** What a country's choice costs or needs, from the host: marked on the map before the tap, and read with it. */
  note?: ChoiceNote;
  /** A yes/no answer drawn as one half of the decision card, with the line under it (#776); the half styles it. */
  half?: "yes" | "no";
  /** The card's own rules text for this answer, under its name inside the button (#776); left out, none. */
  line?: string;
  /** Given: tapping the choice sends nothing and calls this instead, a step on the screen such as "Intervene", after
   *  which the countries glow (#775). `value` is then only a sample of where it leads. */
  step?: () => void;
};

/** The choices about the card in play go on it, when it is shown (#775); otherwise above the hand. */
export const onPlayed = (played: CardId | undefined): Pick<Choice, "cards" | "inPlay"> =>
  played === undefined ? {} : { cards: [played], inPlay: true };

/**
 * Why `choice` cannot be tapped (#916): its own `why`, or what `unavailable` says of its answer (a step such as
 * "Intervene" sends nothing, so only its own); null when it can be tapped.
 */
export function whyNot(choice: Choice, unavailable?: Unavailable): string | null {
  if (choice.why !== undefined) return choice.why;
  return choice.step === undefined ? (unavailable?.(choice.value) ?? null) : null;
}

/** Whether `choice` can be tapped: not marked disabled, and nothing says why it cannot (whyNot). */
export const canTap = (choice: Choice, unavailable?: Unavailable): boolean =>
  choice.disabled !== true && whyNot(choice, unavailable) === null;

/** The smallest tap target (.claude/rules/app.md). */
export const BUTTON_STYLE = { minHeight: 44, minWidth: 44 } as const;

/** The hint under the question when the choices are on a card in the hand strip (the card in play opens by itself). */
export const TAP_A_CARD = "Tap a card to see what you can do with it.";

/** The hint when the choices are on the card in play and the player has folded it to its tab (a tap on a country's
 *  box folds it): it says where the choices went (playtest round 1, 19 Dec 2026: a tester was stuck with the card
 *  folded). While the card is open it shows nothing, so the question keeps its one line. */
export const ON_CARD_IN_PLAY = "Your choices are on the card in play.";

/** Whether the player has folded the card in play to its tab; game/playedCard.tsx provides it. */
export const CardInPlayFolded = createContext(false);

function OnCardInPlayHintInner() {
  return useContext(CardInPlayFolded) ? <span className="decision-hint">{` — ${ON_CARD_IN_PLAY}`}</span> : null;
}

/** Memo-wrapped as it holds a hook, so the prompt walkers in tests (promptTree.ts) step over it. */
const OnCardInPlayHint = memo(OnCardInPlayHintInner);

/** The hint after the question when the choices are countries, which glow on the map (L7, #487). */
export const TAP_A_COUNTRY = "Tap a glowing country on the map.";

/** The hint in List view, where no country glows: the list's own buttons, named by what they do (#1093). */
const LIST_BUTTON: Readonly<Partial<Record<AnswerValue["kind"], string>>> = {
  placeInfluence: "Tap a Place button in the list.",
  chooseAction: "Tap an Intervene button in the list.",
  realign: "Tap a Realign button in the list.",
};

/** The hint for country choices in List view (#1093). */
export const listHint = (kind: AnswerValue["kind"]): string => LIST_BUTTON[kind] ?? "Tap a button in the list.";

/** The draw number a mark such as "4+" or "4+!" names; null for "1+" (any draw works), "no" and "×2". */
function drawOf({ mark }: ChoiceNote): number | null {
  const draw = Number.parseInt(mark, 10);
  return draw > 1 ? draw : null;
}

/**
 * What the marks on the glowing countries mean, in a few words after the hint; empty when no country has one. The
 * example is a mark that shows: 4+ when a country has it, else the lowest.
 */
export function markWords(kind: AnswerValue["kind"], notes: readonly ChoiceNote[]): string {
  if (notes.length === 0) return "";
  if (kind === "placeInfluence") return " ×2 costs 2 points.";
  const draws = notes.map(drawOf).filter((draw) => draw !== null);
  const draw = draws.includes(4) ? 4 : Math.min(...draws);
  const words = [
    ...(draws.length > 0 ? [`${draw}+ needs a draw of ${draw} or more`] : []),
    ...(notes.some((note) => note.crisis) ? ["! causes a crisis"] : []),
  ];
  return words.length === 0 ? "" : ` ${words.join("; ")}.`;
}

function CountryHintInner({ kind, marks }: Readonly<{ kind: AnswerValue["kind"]; marks: string }>) {
  const { list } = useScreenFlags();
  const hint = list ? listHint(kind) : TAP_A_COUNTRY + marks;
  return <span className="decision-hint">{` — ${hint}`}</span>;
}

/** The hint for country choices: the map's, or in List view the list's buttons. Memo-wrapped as it holds a hook, so
 *  the prompt walkers in tests (promptTree.ts) step over it. */
const CountryHint = memo(CountryHintInner);

/** The question's id, from the decision's id (no useId: tests call prompts as plain functions). */
export const questionIdOf = (decision: Decision): string => `decision-${decision.id}-question`;

type MaybeUnavailable = Unavailable | undefined;

/**
 * The choices as buttons. One that cannot be sent stays focusable and is marked `aria-disabled` (a natively disabled
 * button takes no tap, hover or focus, so it could not say why); a tap on it sends nothing. Its reason shows once
 * under the buttons, named by the button's description and title (#916).
 */
function ChoiceButtons({
  choices,
  onAnswer,
  unavailable,
  onCard = false,
  whyId,
}: Readonly<{
  choices: Choice[];
  onAnswer: (value: AnswerValue) => void;
  unavailable?: MaybeUnavailable;
  onCard?: boolean;
  /** The id the reasons' lines start with, unique on the screen. */
  whyId: string;
}>) {
  const whys = choices.map((choice) =>
    choice.disabled === true && choice.why === undefined ? null : whyNot(choice, unavailable),
  );
  const lines = [...new Set(whys.filter((why): why is string => why !== null))];
  const idOf = (why: string): string => `${whyId}-${lines.indexOf(why)}`;
  return (
    <>
      <div className={choices.some((choice) => choice.half !== undefined) ? "decision-halves" : undefined}>
        {choices.map((choice, i) => {
          const why = whys[i] ?? null;
          const off = why !== null;
          return (
            <button
              key={choice.text}
              type="button"
              style={BUTTON_STYLE}
              data-half={choice.half}
              disabled={choice.disabled === true && !off}
              aria-disabled={off ? true : undefined}
              aria-describedby={off ? idOf(why) : undefined}
              title={why ?? undefined}
              onClick={() => {
                if (off) return;
                if (choice.step) choice.step();
                else onAnswer(choice.value);
              }}
            >
              {onCard ? (choice.onCard ?? choice.text) : choice.text}
              {choice.line !== undefined && <span className="answer-line">{choice.line}</span>}
            </button>
          );
        })}
      </div>
      {lines.map((why) => (
        <p key={why} id={idOf(why)} className="choice-why">
          {why}
        </p>
      ))}
    </>
  );
}

/**
 * The decision card (#776): the card that asks, the question and the answers, above the hand strip. A yes/no is the big
 * card with two halves; the other answers (Pass, Stop realigning) make a slim card that leaves the map in view. The
 * question is read in the thin banner, which names the group, so it is hidden from a screen reader here.
 */
export function DecisionCard({
  questionId,
  question,
  asking,
  big,
  note,
  children,
}: Readonly<{
  questionId: string;
  question: string;
  asking?: ReactNode;
  big: boolean;
  note?: string | undefined;
  children: ReactNode;
}>) {
  return (
    <section
      role="group"
      aria-labelledby={questionId}
      className="decision-answers decision-card"
      data-size={big ? "big" : "slim"}
    >
      {big && (
        <p className="decision-card-question" aria-hidden="true">
          {question}
        </p>
      )}
      {children}
      {note !== undefined && <p className="decision-note">{note}</p>}
      {/* Last in the page order, so the keyboard lands on the first answer, not here; first on the screen (order). */}
      {asking}
    </section>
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
  unavailable,
  noteOf,
  asking,
  note,
}: Readonly<{
  decision: Decision;
  question: string;
  choices: Choice[];
  /** One line of background under the choices, such as why the score track starts where it does (#1102); left out, none. */
  note?: string | undefined;
  onAnswer?: ((value: AnswerValue) => void) | undefined;
  place?: PromptPlace | undefined;
  /** The card that asks, as a button that opens it whole (game/askingCard.tsx, #776); drawn on the decision card. */
  asking?: ReactNode;
  /** Given: a choice it gives a reason for is drawn unavailable, with the reason (the tutorial, #641; #916). */
  unavailable?: MaybeUnavailable;
  /** Given: the notes the map marks on the country choices, which the hint explains. */
  noteOf?: NoteOf | undefined;
}>) {
  const questionId = questionIdOf(decision);
  if (onAnswer && typeof place === "object") {
    const own = choices.filter((choice) => choice.cards?.includes(place.card) === true);
    if (own.length === 0) return null;
    // Named by the question in the thin banner, so the question's words are on the screen once.
    return (
      <section role="group" aria-labelledby={questionId} className="lifted-choices">
        <ChoiceButtons
          choices={own}
          onAnswer={onAnswer}
          unavailable={unavailable}
          onCard
          whyId={`${questionId}-why-${place.card}`}
        />
      </section>
    );
  }
  if (typeof place === "object") return null;
  if (onAnswer && place === "thin") {
    const countries = choices.filter((choice) => choice.country !== undefined);
    const countryKind = countries[0]?.value.kind;
    const notes = countries
      .filter((choice) => canTap(choice, unavailable))
      .flatMap((choice) => noteOf?.(choice.value) ?? []);
    return (
      <p className="decision-question">
        <span id={questionId}>{question}</span>
        {choices.some((choice) => choice.cards !== undefined && choice.inPlay !== true) && (
          <span className="decision-hint">{` — ${TAP_A_CARD}`}</span>
        )}
        {choices.some((choice) => choice.inPlay === true) && <OnCardInPlayHint />}
        {countryKind !== undefined && <CountryHint kind={countryKind} marks={markWords(countryKind, notes)} />}
      </p>
    );
  }
  if (onAnswer && place === "banner") {
    const own = choices.filter((choice) => choice.cards === undefined && choice.country === undefined);
    if (own.length === 0) return null;
    return (
      <DecisionCard
        questionId={questionId}
        question={question}
        asking={asking}
        big={own.some((c) => c.half)}
        note={note}
      >
        <ChoiceButtons choices={own} onAnswer={onAnswer} unavailable={unavailable} whyId={`${questionId}-why-banner`} />
      </DecisionCard>
    );
  }
  return (
    <section role="group" aria-labelledby={questionId}>
      <p id={questionId}>{question}</p>
      {onAnswer ? (
        <ChoiceButtons choices={choices} onAnswer={onAnswer} unavailable={unavailable} whyId={`${questionId}-why`} />
      ) : (
        <ul>
          {choices.map((choice) => (
            <li key={choice.text}>{choice.text}</li>
          ))}
        </ul>
      )}
      {note !== undefined && <p className="decision-note">{note}</p>}
    </section>
  );
}
