// The yes/no prompt on the decision card (#776): two halves, each with the asking card's own line from its rules text;
// a card with no split (a fixture) shows a bare Yes and No; each answer's name includes its line.
import type { Decision, Frame } from "@terminal-dusk/engine";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptProps } from "./promptTypes.ts";
import { promptProps } from "./test/promptProps.ts";

const decision: Decision = { id: "d1", side: "lio", kind: "yesNo", options: {} };
const stack: Frame[] = [{ kind: "program", steps: [], next: 0, vars: [], source: "ask" }];
const RULES = "LIO chooses: Go? If yes, LIO spends 2 points on one action; if no, LIO spends 1 point on actions.";

const banner = (rules: ((card: string) => string | undefined) | undefined): string =>
  renderToString(
    createElement(decisionPrompts.yesNo, { ...promptProps(decision, () => {}), stack, rules, place: "banner" }),
  );

describe("the yes/no prompt's two halves", () => {
  it("draw Yes and No with the card's own line under each, inside the button", () => {
    const out = banner(() => RULES);
    expect(out).toMatch(
      /<button[^>]*data-half="yes"[^>]*>Yes<span class="answer-line">LIO spends 2 points on one action\.<\/span>/,
    );
    expect(out).toMatch(
      /<button[^>]*data-half="no"[^>]*>No<span class="answer-line">LIO spends 1 point on actions\.<\/span>/,
    );
    expect(out).toContain('data-size="big"');
  });

  it("say what a spend is worth now, with the modifiers in force that the screen passes (playtest round 4)", () => {
    const modifiers = [{ mod: { hook: "opsValue", side: "lio", add: 1 } }] as unknown as PromptProps["modifiers"];
    const props = {
      ...promptProps(decision, () => {}),
      stack,
      rules: () => RULES,
      place: "banner" as const,
      modifiers,
    };
    const out = renderToString(createElement(decisionPrompts.yesNo, props));
    expect(out).toContain("LIO spends 2 points (worth 3 now) on one action.");
    expect(out).toContain("LIO spends 1 point (worth 2 now) on actions.");
  });

  it("fall back to a bare Yes and No for a card whose text has no split", () => {
    const out = banner(() => "Draw a card.");
    expect(out).not.toContain("answer-line");
    expect(out).toMatch(/data-half="yes"[^>]*>Yes<\/button>/);
    expect(out).toMatch(/data-half="no"[^>]*>No<\/button>/);
  });

  it("fall back to a bare Yes and No when the screen has no rules text at all", () => {
    expect(banner(undefined)).not.toContain("answer-line");
  });
});

describe("a yes/no both sides answer at once (playtest round 1)", () => {
  const both: Decision = { ...decision, id: "d1-lio", simultaneousGroup: "g1" };
  const drawn = (d: Decision): string =>
    renderToString(
      createElement(decisionPrompts.yesNo, { ...promptProps(d, () => {}), stack, rules: () => RULES, place: "banner" }),
    );

  it("says the rival answers at the same time, in secret", () => {
    expect(drawn(both)).toContain('<p class="decision-note">SAE answers at the same time, in secret.</p>');
    expect(drawn({ ...both, side: "sae" })).toContain("LIO answers at the same time, in secret.");
  });

  it("says nothing of the rival when only this side answers", () => {
    expect(drawn(decision)).not.toContain("decision-note");
  });
});
