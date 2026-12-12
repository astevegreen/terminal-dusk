// The opening before turn 1 on screen (#1073): the secret Contingency bid offers each number left in the side's own
// deck, the bid's reveal has a log line, the winner chooses to place first or second (#1097) with a prompt and a log
// line, and the opening's placings are ordinary placing prompts.
import { createElement } from "react";
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { BID_NOTE } from "./openingPrompts.tsx";
import { decisionPrompts } from "./decisionPrompts.tsx";
import { waitingPrompt } from "./game/screenPrompts.tsx";
import type { PromptData } from "./game/screenPrompts.tsx";
import { createLocalMatch } from "./transport/localMatch.ts";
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

  it("asks the side to bid in secret, says the higher bid chooses its place, and that the card is set aside", () => {
    const html = renderToString(
      createElement(decisionPrompts.bidContingency, { ...promptProps(bid("lio")), contingency: DECKS }),
    );
    expect(html).toContain("LIO: bid in secret. Higher picks first or second; the card sits out until a reshuffle");
    expect(html).toContain("<li>Bid 1</li><li>Bid 9</li>");
  });

  it("says under the numbers which card a bid uses up, what the number means and what a tie does (#1156)", () => {
    const html = renderToString(
      createElement(decisionPrompts.bidContingency, {
        ...promptProps(bid("lio")),
        contingency: DECKS,
        place: "banner",
      }),
    );
    expect(html).toContain(BID_NOTE);
    expect(BID_NOTE).toContain("the higher number wins, a tie bids again");
    expect(BID_NOTE).toContain("the card you bid is used up until the deck reshuffles");
  });

  it("says in one line, under the numbers, why the track starts at SAE +7 (#1102)", () => {
    const html = renderToString(
      createElement(decisionPrompts.bidContingency, {
        ...promptProps(bid("lio"), () => {}),
        contingency: DECKS,
        score: 7,
        place: "banner",
      }),
    );
    expect(html).toContain(
      "The score track starts at SAE +7, to even the game: played from the middle, LIO won far more games than SAE.",
    );
    expect(html.indexOf("Bid 9")).toBeLessThan(html.indexOf("The score track starts"));
  });

  it("says nothing of the start when the track is even or leans to LIO, or the frame gives no score", () => {
    for (const score of [undefined, 0, -3]) {
      const html = renderToString(
        createElement(decisionPrompts.bidContingency, {
          ...promptProps(bid("lio"), () => {}),
          contingency: DECKS,
          score,
          place: "banner",
        }),
      );
      expect(html, String(score)).not.toContain("The score track starts");
    }
  });

  it("offers no number when the frame gives no decks", () => {
    const props = promptProps(bid("lio"), () => {});
    expect(buttonsOf(createElement(decisionPrompts.bidContingency, props))).toEqual([]);
  });
});

describe("the bid on the game screen", () => {
  it("offers the numbers of the frame's own deck: the screen passes the public decks to the prompt", () => {
    const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "opening-screen", () => 0);
    if (!made.ok) throw new Error(made.error.code);
    let frame: Frame | null = null;
    made.value.transportFor("lio").subscribe((f) => (frame = f))();
    const start = frame!;
    expect(start.decision?.kind).toBe("bidContingency");
    const data = {
      frame: start,
      label: (card: string) => card,
      question: () => undefined,
      affiliation: () => "neutral",
      played: undefined,
      handPoints: undefined,
    } as unknown as PromptData;
    const buttons = buttonsOf(<>{waitingPrompt(data, () => {}, "banner")}</>);
    const numbers = [...new Set(start.view.public.contingency!.lio.left)].sort((a, b) => a - b);
    expect(numbers.length).toBeGreaterThan(1);
    expect(buttons.map((b) => b.text)).toEqual(numbers.map((n) => `Bid ${n}`));
  });

  it("shows the reason for the +7 start at turn 1's first prompt of a normal game, but not in the tutorial, whose coach says it (#1102)", () => {
    const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "opening-start", () => 0);
    if (!made.ok) throw new Error(made.error.code);
    let frame: Frame | null = null;
    made.value.transportFor("lio").subscribe((f) => (frame = f))();
    const data = {
      frame: frame!,
      label: (card: string) => card,
      question: () => undefined,
      affiliation: () => "neutral",
      played: undefined,
      handPoints: undefined,
    } as unknown as PromptData;
    expect(frame!.view.public.score).toBe(7);
    const line = "The score track starts at SAE +7, to even the game";
    expect(renderToString(<>{waitingPrompt(data, () => {}, "banner")}</>)).toContain(line);
    const coached = { ...data, unavailable: () => null } as unknown as PromptData;
    expect(renderToString(<>{waitingPrompt(coached, () => {}, "banner")}</>)).not.toContain(line);
  });
});

describe("the opening bid's log line", () => {
  const names: GameNames = { card: (id) => id, era: (id) => id, region: (id) => id, country: (id) => id };
  const line = (lio: number, sae: number, winner: "lio" | "sae" | null) =>
    logLine({ kind: "openingBid", visibility: "public", lio, sae, winner }, names);

  it("tells both numbers and that the winner chooses when to place (#1097)", () => {
    expect(line(2, 5, "sae")).toBe("Opening bid: LIO 2, SAE 5. SAE wins and chooses when to place.");
    expect(line(6, 1, "lio")).toBe("Opening bid: LIO 6, SAE 1. LIO wins and chooses when to place.");
  });

  it("tells a tie, and that both bid again", () => {
    expect(line(3, 3, null)).toBe("Opening bid: LIO 3, SAE 3. A tie: both bid again.");
  });
});

describe("the bid winner's choice of order (#1097)", () => {
  const order: Decision = { id: "d3", side: "sae", kind: "openingOrder", options: {} };
  const names: GameNames = { card: (id) => id, era: (id) => id, region: (id) => id, country: (id) => id };

  it("asks the winner, with two buttons that send first and second", () => {
    const sent: AnswerValue[] = [];
    const buttons = buttonsOf(
      createElement(
        decisionPrompts.openingOrder,
        promptProps(order, (v) => sent.push(v)),
      ),
    );
    for (const b of buttons) b.click();
    expect(buttons.map((b) => b.text)).toEqual(["Place first", "Place second"]);
    expect(sent).toEqual([
      { kind: "openingOrder", place: "first" },
      { kind: "openingOrder", place: "second" },
    ]);
    expect(renderToString(createElement(decisionPrompts.openingOrder, promptProps(order)))).toContain(
      "SAE won the bid: place your opening influence first or second?",
    );
  });

  it("has a log line naming the choice and the side that places first", () => {
    const chosen = (side: "lio" | "sae", first: "lio" | "sae") =>
      logLine({ kind: "openingOrderChosen", visibility: "public", side, first }, names);
    expect(chosen("sae", "sae")).toBe("SAE chose to place first: SAE places first.");
    expect(chosen("sae", "lio")).toBe("SAE chose to place second: LIO places first.");
    expect(chosen("lio", "lio")).toBe("LIO chose to place first: LIO places first.");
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
