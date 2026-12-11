// The opening before turn 1 on screen (#1073): the secret Contingency bid offers each number left in the side's own
// deck, the bid's reveal has a log line, and the opening's placings are ordinary placing prompts.
import { createElement } from "react";
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptProps } from "./decisionPrompts.tsx";
import type { GameNames } from "./displayText.ts";
import { logLine } from "./eventPresentation.ts";
import { promptProps } from "./test/promptProps.ts";
import { buttonsOf } from "./testMode/promptTree.ts";

const bid = (side: Decision["side"]): Decision => ({
  id: "d1-" + side,
  side,
  kind: "bidContingency",
  options: { from: "contingency" },
  simultaneousGroup: "g1",
});

/** SAE's deck holds 4 twice: one button for it. LIO's numbers are never offered to SAE. */
const DECKS = {
  lio: { left: [1, 9], cards: 2 },
  sae: { left: [2, 4, 4, 6], cards: 4 },
  world: { left: [3], cards: 1 },
} as unknown as PromptProps["contingency"];

describe("the bidContingency prompt", () => {
  it("has one button per different number left in the side's own deck, lowest first, that sends that number", () => {
    const sent: AnswerValue[] = [];
    const props = { ...promptProps(bid("sae"), (v) => sent.push(v)), contingency: DECKS };
    const buttons = buttonsOf(createElement(decisionPrompts.bidContingency, props));
    for (const b of buttons) b.click();
    expect(buttons.map((b) => b.text)).toEqual(["Bid 2", "Bid 4", "Bid 6"]);
    expect(sent).toEqual([2, 4, 6].map((value) => ({ kind: "bidContingency", value })));
  });

  it("asks the side to bid in secret, and says the higher number places second", () => {
    const html = renderToString(
      createElement(decisionPrompts.bidContingency, { ...promptProps(bid("lio")), contingency: DECKS }),
    );
    expect(html).toContain("LIO: bid a Contingency card in secret. The higher number places second");
    expect(html).toContain("<li>Bid 1</li><li>Bid 9</li>");
  });

  it("offers no number when the frame gives no decks", () => {
    const props = promptProps(bid("lio"), () => {});
    expect(buttonsOf(createElement(decisionPrompts.bidContingency, props))).toEqual([]);
  });
});

describe("the opening bid's log line", () => {
  const names: GameNames = { card: (id) => id, era: (id) => id, region: (id) => id, country: (id) => id };
  const line = (lio: number, sae: number, winner: "lio" | "sae" | null) =>
    logLine({ kind: "openingBid", visibility: "public", lio, sae, winner }, names);

  it("tells both numbers and who places first and second", () => {
    expect(line(2, 5, "sae")).toBe("Opening bid: LIO 2, SAE 5. SAE wins and places second; LIO places first.");
    expect(line(6, 1, "lio")).toBe("Opening bid: LIO 6, SAE 1. LIO wins and places second; SAE places first.");
  });

  it("tells a tie, and that both bid again", () => {
    expect(line(3, 3, null)).toBe("Opening bid: LIO 3, SAE 3. A tie: both bid again.");
  });
});

describe("the opening's placing", () => {
  it("is a placing prompt: one button per country of the side's list, named, with the points left", () => {
    const sent: AnswerValue[] = [];
    const placing: Decision = {
      id: "d4",
      side: "sae",
      kind: "placeInfluence",
      options: { points: 7, countries: ["alpha", "bravo"] },
    };
    const props = promptProps(placing, (v) => sent.push(v));
    const buttons = buttonsOf(createElement(decisionPrompts.placeInfluence, props));
    for (const b of buttons) b.click();
    expect(buttons.map((b) => b.text)).toEqual(["Place in Alpha", "Place in Bravo"]);
    expect(sent).toEqual([
      { kind: "placeInfluence", country: "alpha" },
      { kind: "placeInfluence", country: "bravo" },
    ]);
    expect(renderToString(createElement(decisionPrompts.placeInfluence, promptProps(placing)))).toContain(
      "SAE: place 1 influence (7 points left)",
    );
  });
});
