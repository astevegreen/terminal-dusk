// Decision prompts, the question and group half: the yes/no prompt's question, the discardCards prompt, and each
// prompt being a group named by its question. The buttons and the read-only listing are in decisionPrompts.test.tsx;
// the shared helpers are test/decisionPromptsKit.tsx.
import { createElement } from "react";
import type { AnswerValue, Decision, Frame as StackFrame } from "@terminal-dusk/engine";
import { firstDeckCardName, firstDeckCardQuestion } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptProps } from "./decisionPrompts.tsx";
import { decision, label, noQuestion, play, pressAll, readOnly } from "./test/decisionPromptsKit.tsx";
import { testCountryName } from "./test/promptProps.ts";
import { buttonsOf } from "./testMode/promptTree.ts";

describe("the yes/no prompt names the card that asks and its question", () => {
  const program = (source?: string): StackFrame => ({
    kind: "program",
    steps: [],
    next: 0,
    vars: [],
    ...(source ? { source } : {}),
  });
  const ifBlock: StackFrame = { kind: "if", steps: [], next: 0, vars: [] };
  const asked = "e1-lio-002";
  const expected = `SAE, ${firstDeckCardName(asked)}: Honour the assurances?`;
  /** The question's paragraph, with the id its group is labelled by. */
  const questionLine = (question: string): string => `<p id="decision-d1-question">${question}</p>`;
  const text = (stack: StackFrame[], onAnswer?: PromptProps["onAnswer"]) =>
    renderToString(
      <decisionPrompts.yesNo
        decision={decision("yesNo", {})}
        hand={[]}
        known={[]}
        label={firstDeckCardName}
        country={testCountryName}
        stack={stack}
        question={firstDeckCardQuestion}
        affiliation={() => "sae"}
        {...(onAnswer ? { onAnswer } : {})}
      />,
    );

  it("shows '<side>, <card name>: <question>' when the program frame's source card has a question", () => {
    expect(firstDeckCardName(asked)).not.toBe(asked);
    expect(text([program(), program(asked)], () => {})).toContain(questionLine(expected));
  });
  it("still finds the program's source card when an if frame is above it", () => {
    expect(text([program(asked), ifBlock, ifBlock], () => {})).toContain(questionLine(expected));
  });
  it("uses the nearest program frame from the top, not a lower one", () => {
    expect(text([program(asked), program()], () => {})).toContain(questionLine("SAE: yes or no?"));
  });
  it("falls back to '<side>: yes or no?' with no source card", () => {
    expect(text([program(), ifBlock], () => {})).toContain(questionLine("SAE: yes or no?"));
    expect(text([], () => {})).toContain(questionLine("SAE: yes or no?"));
  });
  it("falls back to '<side>: yes or no?' when the source card has no question", () => {
    expect(firstDeckCardQuestion("e1-lio-001")).toBeUndefined();
    expect(text([program("e1-lio-001")], () => {})).toContain(questionLine("SAE: yes or no?"));
  });
  it("keeps the Yes and No buttons and their answers with a question shown", () => {
    const sent: AnswerValue[] = [];
    const props: PromptProps = {
      decision: decision("yesNo", {}),
      hand: [],
      known: [],
      label: firstDeckCardName,
      country: testCountryName,
      stack: [program(asked)],
      question: firstDeckCardQuestion,
      affiliation: () => "sae",
      onAnswer: (v) => sent.push(v),
    };
    const buttons = buttonsOf(createElement(decisionPrompts.yesNo, props));
    for (const b of buttons) b.click();
    expect({ texts: buttons.map((b) => b.text), sent }).toEqual({
      texts: ["Yes", "No"],
      sent: [
        { kind: "yesNo", yes: true },
        { kind: "yesNo", yes: false },
      ],
    });
  });
  it("shows the same text read-only, with no buttons", () => {
    const html = text([program(asked), ifBlock]);
    expect(html).not.toContain("<button");
    expect(html).toContain(questionLine(expected));
  });
});

describe("the discardCards prompt (#192)", () => {
  const fromHand = decision("discardCards", { from: "hand", count: 2 });
  const fromRival = decision("discardCards", { from: "rivalHand", count: 2 }, "lio");
  const pairs = [
    ["a", "b"],
    ["a", "c"],
    ["b", "c"],
  ];

  it('"hand": one button per set of count cards from the hand, in order, labelled "Discard A and B"', () => {
    expect(pressAll(fromHand, ["a", "b", "c"], ["x", "y"])).toEqual({
      texts: ["Discard Card a and Card b", "Discard Card a and Card c", "Discard Card b and Card c"],
      sent: pairs.map((cards) => ({ kind: "discardCards", cards })),
    });
  });

  it('"rivalHand": the sets come from the cards the viewer knows, not its own hand', () => {
    expect(pressAll(fromRival, ["x", "y"], ["a", "b", "c"])).toEqual({
      texts: ["Discard Card a and Card b", "Discard Card a and Card c", "Discard Card b and Card c"],
      sent: pairs.map((cards) => ({ kind: "discardCards", cards })),
    });
  });

  it("renders both cases read-only with renderToString: the question and the choices as text, no buttons", () => {
    const own = readOnly(fromHand, ["a", "b", "c"], ["x"]);
    const rival = readOnly(fromRival, ["x"], ["a", "b", "c"]);
    expect(own).toContain("SAE: discard 2 cards from your hand");
    expect(rival).toContain("LIO: discard 2 cards from the rival&#x27;s hand");
    for (const html of [own, rival]) {
      expect(html).not.toContain("<button");
      expect(html).toContain("<li>Discard Card a and Card b</li><li>Discard Card a and Card c</li>");
      expect(html).not.toContain("Card x");
    }
  });

  it("with one card to discard, offers each card on its own", () => {
    const d = decision("discardCards", { from: "hand", count: 1 });
    expect(pressAll(d, ["a", "b"]).texts).toEqual(["Discard Card a", "Discard Card b"]);
  });
});

describe("each prompt is a group named by its question", () => {
  const kinds: [Decision, string[]][] = [
    [decision("yesNo", {}), []],
    [decision("chooseCard", { from: "hand" }, "lio"), ["a"]],
    [decision("playCardAs", play), ["a"]],
    [decision("rivalEventOrder", {}, "lio"), []],
    [decision("discardCards", { from: "hand", count: 1 }), ["a"]],
    [decision("placeInfluence", { points: 1, countries: ["alpha"] }), []],
    [decision("chooseAction", { points: 1, actions: ["place", "intervene", "realign"], targets: ["alpha"] }), []],
    [decision("realign", { attempts: 1, targets: ["alpha"] }), []],
  ];
  const answerable = (d: Decision, hand: string[]) => {
    const Prompt = decisionPrompts[d.kind];
    return renderToString(
      <Prompt
        decision={d}
        hand={hand}
        known={[]}
        label={label}
        country={testCountryName}
        affiliation={() => "sae"}
        stack={[]}
        question={noQuestion}
        onAnswer={() => {}}
      />,
    );
  };
  const opening = (id: string, side: Decision["side"]): Decision => ({
    ...decision("chooseCard", { from: "hand" }, side),
    id,
  });
  it("puts every prompt in a role=group section labelled by the question's element, id from decision.id", () => {
    for (const [d, hand] of kinds) {
      for (const html of [readOnly(d, hand), answerable(d, hand)]) {
        expect(html).toMatch(
          /^<section role="group" aria-labelledby="decision-d1-question"><p id="decision-d1-question">/,
        );
      }
    }
  });
  it("gives two prompts with different decision ids different question ids", () => {
    const lio = readOnly(opening("d3-lio", "lio"), []);
    const sae = readOnly(opening("d3-sae", "sae"), []);
    expect(lio).toContain('aria-labelledby="decision-d3-lio-question"><p id="decision-d3-lio-question">');
    expect(sae).toContain('aria-labelledby="decision-d3-sae-question"><p id="decision-d3-sae-question">');
  });
  it("keeps the read-only choices a plain <ul> of <li>, never a group", () => {
    const html = readOnly(decision("yesNo", {}), []);
    expect(html).toContain("<ul><li>Yes</li><li>No</li></ul>");
    expect(html).not.toMatch(/<ul [^>]*role=/);
  });
});
