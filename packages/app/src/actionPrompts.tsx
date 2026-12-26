// The prompts about the map and the points: placing, the action menu and realigning (split from decisionPrompts.tsx).
import type { DecisionOptions, PointsAction, Side } from "@terminal-dusk/engine";
import { countryChoices } from "./countryChoices.ts";
import { SIDE_NAME } from "./displayText.ts";
import { Choices, canTap, onPlayed, whyNot } from "./promptChoices.tsx";
import type { Choice } from "./promptChoices.tsx";
import type { PromptProps } from "./promptTypes.ts";

/**
 * After the opening's order is chosen (#1086, #1097), what the placing prompt adds so the order is never missed:
 * ". LIO places first." (the side the bid's winner chose), for both sides. Kept short: the thin banner must stay on
 * one line in every theme. Nothing once the opening is over, or while the order is not chosen yet.
 */
function placingOrderNote(first: Side | undefined): string {
  return first === undefined ? "" : `. ${SIDE_NAME[first]} places first.`;
}

/** The limits a card sets on where its points go, in the folded card's words (#1106); empty without any. */
function placingLimits(options: DecisionOptions): string {
  const once = "oncePerCountry" in options && options.oncePerCountry === true ? ", at most 1 in each country" : "";
  return once + ("flatCost" in options && options.flatCost === true ? ", at no added cost" : "");
}

/**
 * A placing (R16a): one choice per country the decision lists, in its order, with the points left and any limits in the
 * question. A country the side cannot afford now is refused by the transport, like any illegal pick.
 */
export function PlaceInfluencePrompt({
  decision,
  country,
  opening,
  onAnswer,
  place,
  unavailable,
  noteOf,
  asking,
}: Readonly<PromptProps>) {
  const options = decision.options;
  const points = "points" in options ? options.points : 0;
  return (
    <Choices
      decision={decision}
      question={
        `${SIDE_NAME[decision.side]}: place 1 influence (${points} point${points === 1 ? "" : "s"} left)` +
        placingLimits(options) +
        placingOrderNote(opening?.first)
      }
      choices={countryChoices(decision, country)}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
      noteOf={noteOf}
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
export function ChooseActionPrompt(props: Readonly<PromptProps>) {
  const { decision, played, onAnswer, place, unavailable, noteOf, asking } = props;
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
      noteOf={noteOf}
      asking={asking}
    />
  );
}

/**
 * A realignment attempt (R16c): one choice per country the decision lists, then a choice to stop (the attempts
 * left unmade), with the attempts left in the question.
 */
export function RealignPrompt({ decision, country, onAnswer, place, unavailable, asking }: Readonly<PromptProps>) {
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
