// The opening's bid before turn 1 (#1073; docs/design/core-loop.md, "Before turn 1: the opening"), and the winner's
// choice to place first or second (#1097). The opening's placings are ordinary placeInfluence decisions, drawn by
// PlaceInfluencePrompt. Like every prompt it only lists what
// the decision asks; an illegal pick is refused by the transport (.claude/rules/app.md, no rules logic).
import { SIDE_NAME, scoreShort } from "./displayText.ts";
import { Choices } from "./promptChoices.tsx";
import type { Choice } from "./promptChoices.tsx";
import type { PromptProps } from "./promptTypes.ts";

/**
 * Why the track starts where it does, in one line at turn 1's first prompt (#1102): the reason docs/design/map-and-points.md
 * gives for starting it towards SAE (the 7-step shift of #515). Only when the track leans to SAE, as it does at the start.
 */
export function trackStartNote(score: number | undefined): string | undefined {
  if (score === undefined || score <= 0) return undefined;
  return `The score track starts at ${scoreShort(score)}, to even the game: played from the middle, LIO won far more games than SAE.`;
}

/** What a bid is, in one line under the numbers (#1156, G3): which card it uses up, what the number means, and a tie. */
export const BID_NOTE =
  "Your bid is a card from your own Contingency deck: the higher number wins, a tie bids again, and the card you bid is used up until the deck reshuffles.";

/** The note under the bid's numbers: what a bid is, then why the track starts where it does, when it leans. */
export function bidNote(score: number | undefined): string {
  const start = trackStartNote(score);
  return start === undefined ? BID_NOTE : `${BID_NOTE} ${start}`;
}

/**
 * The secret bid: one choice per different number left in the side's own Contingency deck, lowest first. The
 * numbers are public (the deck's cards left), so offering them gives nothing away; the pick itself stays the side's.
 * The question says what the higher bid wins (#1097) and that the card bid is set aside, as a drawn card is, until its
 * deck next reshuffles (playtest (a), question 3). It is short enough to stay one line in every era's theme at
 * both sizes (eraPages.e2e.ts): Era 1's terminal lettering is the widest, and longer wordings wrapped there only.
 */
export function BidContingencyPrompt({
  decision,
  contingency,
  score,
  onAnswer,
  place,
  unavailable,
}: Readonly<PromptProps>) {
  const left = contingency?.[decision.side].left ?? [];
  const numbers = [...new Set(left)].sort((a, b) => a - b);
  const choices: Choice[] = numbers.map((value) => ({
    text: `Bid ${value}`,
    value: { kind: "bidContingency", value },
  }));
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: bid in secret. Higher picks first or second; the card sits out until a reshuffle`}
      choices={choices}
      note={bidNote(score)}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
    />
  );
}

/** The bid's winner chooses its place in the opening (#1097): two choices, first then second. */
export function OpeningOrderPrompt({ decision, onAnswer, place, unavailable }: Readonly<PromptProps>) {
  const choices: Choice[] = [
    { text: "Place first", value: { kind: "openingOrder", place: "first" } },
    { text: "Place second", value: { kind: "openingOrder", place: "second" } },
  ];
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]} won the bid: place your opening influence first or second?`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
    />
  );
}
