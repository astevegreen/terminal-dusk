// Shared helpers of the decision prompt tests (decisionPrompts.test.tsx and decisionPrompts.questions.test.tsx).
import { createElement } from "react";
import type { AnswerValue, Decision, DecisionOptions } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { decisionPrompts } from "../decisionPrompts.tsx";
import type { PromptProps } from "../decisionPrompts.tsx";
import { buttonsOf } from "../testMode/promptTree.ts";
import { testCountryName } from "./promptProps.ts";

export const label = (card: string): string => `Card ${card}`;
export const noQuestion = (): undefined => undefined;
export const play: DecisionOptions = {
  from: "hand",
  uses: { own: ["event", "points"], rival: ["points"], neutral: ["points"] },
};
export const decision = (
  kind: Decision["kind"],
  options: DecisionOptions,
  side: Decision["side"] = "sae",
): Decision => ({
  id: "d1",
  side,
  kind,
  options,
});

/** The buttons of a prompt, and the answers sent when each is pressed in turn. */
export function pressAll(d: Decision, hand: string[], known: string[] = []) {
  const sent: AnswerValue[] = [];
  const props: PromptProps = {
    decision: d,
    hand,
    known,
    label,
    country: testCountryName,
    affiliation: () => "sae", // every card is the deciding side's own (the side is "sae" unless a test says otherwise)
    stack: [],
    question: noQuestion,
    onAnswer: (v) => sent.push(v),
  };
  const buttons = buttonsOf(createElement(decisionPrompts[d.kind], props));
  for (const b of buttons) b.click();
  return { texts: buttons.map((b) => b.text), sent };
}
export const readOnly = (d: Decision, hand: string[], known: string[] = []) => {
  const Prompt = decisionPrompts[d.kind];
  return renderToString(
    <Prompt
      decision={d}
      hand={hand}
      known={known}
      label={label}
      country={testCountryName}
      affiliation={() => "sae"}
      stack={[]}
      question={noQuestion}
    />,
  );
};
