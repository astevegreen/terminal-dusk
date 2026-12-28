// The waiting decision's prompts on the game screen (split from GameScreen.tsx): the props every prompt shares, its
// question for the thin banner or its choices above the hand strip, and its choices on an open card.
import type { CardId, Decision } from "@terminal-dusk/engine";
import type { ReactNode } from "react";
import { countryNames } from "../countryChoices.ts";
import type { CardPoints } from "../displayText.ts";
import { askingCard, decisionPrompts } from "../decisionPrompts.tsx";
import { AskingCard } from "./askingCard.tsx";
import { notesFor, reasonsFor } from "./choiceReasons.ts";
import type { GameScreenProps } from "./GameScreen.tsx";
import { chipsOf } from "./handCards.tsx";
import { WithIntervene } from "./playedCard.tsx";
import type { Intervene } from "./playedCard.tsx";
import { extraPlayStep as extraPlayStepOf, techViewOf } from "./techRace.ts";

export type PromptData = Pick<
  GameScreenProps,
  "frame" | "label" | "question" | "affiliation" | "unavailable" | "everyChoice" | "points" | "rules" | "art"
> & {
  /** The card in play, when it is shown open with the waiting decision's buttons (#775). */
  played: CardId | undefined;
  /** The points a card in the viewer's hand gives now (#914), for "Play for 3 points"; `points` is the printed value. */
  handPoints: CardPoints | undefined;
};

/** The decisions whose answers sit on the decision card with the card that asks (#776). */
const ON_DECISION_CARD: ReadonlySet<Decision["kind"]> = new Set(["yesNo", "extraPlay", "realign", "discardCards"]);

/** The card that asks, as the button on the decision card that opens it whole; none when no card's effect asks, or when
 *  the card in play's tab right above it already names and opens the same card (a realignment; playtest round 3). */
function askingButton({ frame, label, affiliation, points, rules, art, played }: Readonly<PromptData>): ReactNode {
  const waiting = frame.decision;
  const card = waiting && ON_DECISION_CARD.has(waiting.kind) ? askingCard(frame.view.public.stack) : undefined;
  // An era's event is no card to open here (#1106).
  const none = card === undefined || card === played || card === frame.view.public.eraEvent;
  const chip = none ? undefined : chipsOf([card], label, points, affiliation)[0];
  return chip && <AskingCard key={chip.card} chip={chip} rules={rules} art={art} />;
}

/** The props every prompt on the screen shares, from the frame and the display data. */
function shared(data: Readonly<PromptData>) {
  const { frame, label, question, affiliation, played, rules } = data;
  const unavailable = reasonsFor(frame, data.unavailable, data.everyChoice);
  const hand = frame.view.mine?.hand ?? [];
  const known = frame.view.mine?.knowledge ?? [];
  const country = countryNames(frame.view.public.map);
  const stack = frame.view.public.stack;
  const asking = askingButton(data);
  const points = data.handPoints;
  const tech = techViewOf(frame.view.public);
  const extraPlayStep = tech ? extraPlayStepOf(tech) : undefined;
  return {
    hand,
    known,
    label,
    country,
    stack,
    question,
    affiliation,
    unavailable,
    noteOf: notesFor(frame, data.everyChoice),
    points,
    played,
    rules,
    asking,
    extraPlayStep,
    contingency: frame.view.public.contingency,
    modifiers: frame.view.public.modifiers,
    opening: frame.view.public.opening,
  };
}

/**
 * The waiting decision drawn in one of its places: its question for the thin banner, or the choices above the hand
 * strip that use no card in the hand and name no country (#770); nothing when this screen has none to answer.
 */
export function waitingPrompt(
  data: PromptData,
  onAnswer: GameScreenProps["onAnswer"],
  place: "thin" | "banner",
): ReactNode {
  const waiting = data.frame.decision;
  if (!waiting || !onAnswer) return null;
  const Prompt = decisionPrompts[waiting.kind];
  const shown = (intervene?: Intervene) => (
    <Prompt
      key={waiting.id}
      decision={waiting}
      {...shared(data)}
      place={place}
      onAnswer={onAnswer}
      intervene={intervene}
    />
  );
  // In the thin banner the countries' hint follows the card in play's Intervene tap (B65).
  return place === "thin" && data.played !== undefined ? <WithIntervene>{shown}</WithIntervene> : shown();
}

/** The waiting decision's choices for one card, drawn on that card when it is open; nothing when none waits. */
export function CardChoices({
  card,
  onAnswer,
  intervene,
  ...data
}: Readonly<PromptData & { card: CardId; onAnswer: GameScreenProps["onAnswer"]; intervene?: Intervene }>) {
  const waiting = data.frame.decision;
  if (!waiting || !onAnswer) return null;
  const Prompt = decisionPrompts[waiting.kind];
  return <Prompt decision={waiting} {...shared(data)} place={{ card }} onAnswer={onAnswer} intervene={intervene} />;
}
