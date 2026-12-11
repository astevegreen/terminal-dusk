// The opening's bid before turn 1 (#1073; docs/design/core-loop.md, "Before turn 1: the opening"). The opening's
// placings are ordinary placeInfluence decisions, drawn by PlaceInfluencePrompt.
import { SIDE_NAME } from "./displayText.ts";
import { Choices } from "./promptChoices.tsx";
import type { Choice } from "./promptChoices.tsx";
import type { PromptProps } from "./promptTypes.ts";

/**
 * The secret bid: one choice per number left in the side's own Contingency deck (public, from the frame), each once,
 * lowest first. The higher bid wins and places second; both cards are set aside. Legality stays with the transport.
 */
export function BidContingencyPrompt({ decision, contingency, onAnswer, place, unavailable }: Readonly<PromptProps>) {
  const left = contingency?.[decision.side].left ?? [];
  const numbers = [...new Set(left)].sort((a, b) => a - b);
  const choices: Choice[] = numbers.map((value) => ({
    text: String(value),
    value: { kind: "bidContingency", value },
  }));
  return (
    <Choices
      decision={decision}
      question={`${SIDE_NAME[decision.side]}: bid a Contingency card in secret (higher places second)`}
      choices={choices}
      onAnswer={onAnswer}
      place={place}
      unavailable={unavailable}
    />
  );
}
