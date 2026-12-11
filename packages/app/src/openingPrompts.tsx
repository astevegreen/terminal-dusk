// The opening's bid before turn 1 (#1073; docs/design/core-loop.md, "Before turn 1: the opening"). The opening's
// placings are ordinary placeInfluence decisions, drawn by PlaceInfluencePrompt. Like every prompt it only lists what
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

/**
 * The secret bid: one choice per different number left in the side's own Contingency deck, lowest first. The
 * numbers are public (the deck's cards left), so offering them gives nothing away; the pick itself stays the side's.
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
      question={`${SIDE_NAME[decision.side]}: bid a Contingency card in secret. The higher number places second`}
      choices={choices}
      note={trackStartNote(score)}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
    />
  );
}
