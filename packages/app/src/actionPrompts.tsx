// The prompts about the map and the points: placing, the action menu and realigning (split from decisionPrompts.tsx).
import { SIDES } from "@terminal-dusk/engine";
import type { PointsAction, Side } from "@terminal-dusk/engine";
import { countryChoices } from "./countryChoices.ts";
import { SIDE_NAME } from "./displayText.ts";
import { Choices, canTap, onPlayed, whyNot } from "./promptChoices.tsx";
import type { Choice } from "./promptChoices.tsx";
import type { PromptProps } from "./promptTypes.ts";

/**
 * After the opening's bid (#1086), what the placing prompt adds so the order is never missed: ". SAE won the bid, so
 * LIO places first." for the loser, ". LIO won the bid and places second, after SAE." for the winner. Nothing once
 * the opening is over, or while no bid has a winner.
 */
function placingOrderNote(side: Side, winner: Side | undefined): string {
  if (winner === undefined) return "";
  const loser = SIDES.find((s) => s !== winner)!;
  return winner === side
    ? `. ${SIDE_NAME[winner]} won the bid and places second, after ${SIDE_NAME[loser]}.`
    : `. ${SIDE_NAME[winner]} won the bid, so ${SIDE_NAME[side]} places first.`;
}

/**
 * A placing (R16a): one choice per country the decision lists, in its order, with the points left in the
 * question. A country the side cannot afford now is refused by the transport, like any illegal pick.
 */
export function PlaceInfluencePrompt({
  decision,
  country,
  opening,
  onAnswer,
  place,
  unavailable,
  asking,
}: Readonly<PromptProps>) {
  const options = decision.options;
  const points = "points" in options ? options.points : 0;
  return (
    <Choices
      decision={decision}
      question={
        `${SIDE_NAME[decision.side]}: place 1 influence (${points} point${points === 1 ? "" : "s"} left)` +
        placingOrderNote(decision.side, opening?.winner)
      }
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
export function ChooseActionPrompt(props: Readonly<PromptProps>) {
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
