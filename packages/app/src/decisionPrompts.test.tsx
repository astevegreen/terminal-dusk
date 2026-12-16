import { createElement } from "react";
import type { Decision, DecisionOptions, Side } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptProps } from "./decisionPrompts.tsx";
import { decision, label, noQuestion, play, pressAll, readOnly } from "./test/decisionPromptsKit.tsx";
import { testCountryName } from "./test/promptProps.ts";
import { buttonsOf } from "./testMode/promptTree.ts";

// The yes/no question, the discardCards prompt and the prompt groups are in decisionPrompts.questions.test.tsx;
// the shared helpers are test/decisionPromptsKit.tsx.

describe("decisionPrompts with an onAnswer", () => {
  it("yesNo has a Yes and a No button that send the answer", () => {
    expect(pressAll(decision("yesNo", {}), [])).toEqual({
      texts: ["Yes", "No"],
      sent: [
        { kind: "yesNo", yes: true },
        { kind: "yesNo", yes: false },
      ],
    });
  });
  it("chooseCard has one button per card in the hand", () => {
    const d = decision("chooseCard", { from: "hand" }, "lio");
    expect(pressAll(d, ["a", "b", "c"])).toEqual({
      texts: ["Card a", "Card b", "Card c"],
      sent: ["a", "b", "c"].map((card) => ({ kind: "chooseCard", card })),
    });
  });
  it("playCardAs has a button for each card and each use the decision allows", () => {
    expect(pressAll(decision("playCardAs", play), ["a", "b"])).toEqual({
      texts: ["Card a: event", "Card a: points", "Card b: event", "Card b: points"],
      sent: [
        { kind: "playCardAs", card: "a", as: "event" },
        { kind: "playCardAs", card: "a", as: "points" },
        { kind: "playCardAs", card: "b", as: "event" },
        { kind: "playCardAs", card: "b", as: "points" },
      ],
    });
  });
  describe("playCardAs offers each card only the uses its kind allows (#381)", () => {
    // The engine's rule: your own and a neutral card may be played for the event or the points, a rival's for the points only.
    const rules: DecisionOptions = {
      from: "hand",
      uses: { own: ["event", "points"], rival: ["points"], neutral: ["event", "points"] },
    };
    const affiliation = (card: string) => ({ mine: "sae", theirs: "lio", nobody: "neutral" })[card] as Side | "neutral";
    const offered = (card: string) => {
      const props: PromptProps = {
        decision: decision("playCardAs", rules, "sae"),
        hand: [card],
        known: [],
        label,
        country: testCountryName,
        affiliation,
        stack: [],
        question: noQuestion,
        onAnswer: () => {},
      };
      return buttonsOf(createElement(decisionPrompts.playCardAs, props)).map((b) => b.text);
    };
    it("offers event and points for the player's own card", () => {
      expect(offered("mine")).toEqual(["Card mine: event", "Card mine: points"]);
    });
    it("offers points only for a rival's card", () => {
      expect(offered("theirs")).toEqual(["Card theirs: points"]);
    });
    it("offers event and points for a neutral card", () => {
      expect(offered("nobody")).toEqual(["Card nobody: event", "Card nobody: points"]);
    });
    it("offers what the decision says for the card's kind, not a fixed table", () => {
      const props: PromptProps = {
        decision: decision(
          "playCardAs",
          { from: "hand", uses: { own: ["points"], rival: ["event"], neutral: [] } },
          "lio",
        ),
        hand: ["mine", "theirs", "nobody"],
        known: [],
        label,
        country: testCountryName,
        affiliation,
        stack: [],
        question: noQuestion,
        onAnswer: () => {},
      };
      expect(buttonsOf(createElement(decisionPrompts.playCardAs, props)).map((b) => b.text)).toEqual([
        "Card mine: event",
        "Card theirs: points",
      ]);
    });
  });
  it("playCardAs offers only the uses that appear in the decision", () => {
    const d = decision("playCardAs", { from: "hand", uses: { own: ["points"], rival: ["points"], neutral: [] } });
    expect(pressAll(d, ["a"]).texts).toEqual(["Card a: points"]);
  });
  it("extraPlay has a button for each card and use, as a play does, then a Pass button", () => {
    expect(pressAll(decision("extraPlay", play), ["a"])).toEqual({
      texts: ["Card a: event", "Card a: points", "Pass"],
      sent: [
        { kind: "playCardAs", card: "a", as: "event" },
        { kind: "playCardAs", card: "a", as: "points" },
        { kind: "pass" },
      ],
    });
  });
  it("extraPlay names the step the map calls its extra play, not a fixed one", () => {
    const html = (step: string | undefined) =>
      renderToString(
        <decisionPrompts.extraPlay
          decision={decision("extraPlay", play, "lio")}
          hand={["a"]}
          known={[]}
          label={label}
          country={testCountryName}
          stack={[]}
          affiliation={() => "lio"}
          question={noQuestion}
          extraPlayStep={step}
        />,
      );
    expect(html("Orbital Strike")).toContain("LIO: Orbital Strike extra play, or pass");
    expect(html("Orbital Strike")).not.toContain("Hypersonics");
  });
  it("rivalEventOrder has a before and an after button", () => {
    expect(pressAll(decision("rivalEventOrder", {}, "lio"), [])).toEqual({
      texts: ["Event first", "Points first"],
      sent: [
        { kind: "rivalEventOrder", event: "before" },
        { kind: "rivalEventOrder", event: "after" },
      ],
    });
  });
  it("makes every button at least 44 px tall", () => {
    const html = renderToString(
      <decisionPrompts.yesNo
        decision={decision("yesNo", {})}
        hand={[]}
        known={[]}
        label={label}
        country={testCountryName}
        stack={[]}
        affiliation={() => "sae"}
        question={noQuestion}
        onAnswer={() => {}}
      />,
    );
    expect(html.match(/min-height:44px/g)).toHaveLength(2);
  });
});

describe("decisionPrompts without an onAnswer", () => {
  it("shows what is asked and lists the choices as text, with no buttons", () => {
    const cases: [Decision, string[], string[]][] = [
      [decision("yesNo", {}), [], ["SAE: yes or no?", "Yes", "No"]],
      [decision("chooseCard", { from: "hand" }, "lio"), ["a"], ["LIO: pick a lead card", "Card a"]],
      [decision("playCardAs", play), ["a"], ["SAE: play a card for its event or its points", "Card a: event"]],
      [
        decision("rivalEventOrder", {}, "lio"),
        [],
        [
          "LIO: the rival&#x27;s event happens before or after your points? After, a tech race cancels it.",
          "Points first",
        ],
      ],
    ];
    for (const [d, hand, texts] of cases) {
      const html = readOnly(d, hand);
      expect(html).not.toContain("<button");
      for (const text of texts) expect(html).toContain(text);
    }
  });
});
