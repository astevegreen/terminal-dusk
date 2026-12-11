// The opening's bid before turn 1 (#1073; docs/design/core-loop.md, "Before turn 1: the opening"). The opening's
// placings are ordinary placeInfluence decisions, drawn by PlaceInfluencePrompt. Like every prompt it only lists what
// the decision asks; an illegal pick is refused by the transport (.claude/rules/app.md, no rules logic).
import { SIDE_NAME } from "./displayText.ts";
import { Choices } from "./promptChoices.tsx";
import type { Choice } from "./promptChoices.tsx";
import type { PromptProps } from "./promptTypes.ts";

/**
 * The secret bid: one choice per different number left in the side's own Contingency deck, lowest first. The
 * numbers are public (the deck's cards left), so offering them gives nothing away; the pick itself stays the side's.
 */
export function BidContingencyPrompt({ decision, contingency, onAnswer, place, unavailable }: Readonly<PromptProps>) {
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
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
    />
  );
}
