// Where a prompt draws its choices (L6, #486): the choices that use a card in the hand go on that card when it is
// lifted from the hand strip, the question goes in the thin banner (#770), and the decision's own region keeps every
// other choice.
import { createElement } from "react";
import type { AnswerValue, Decision, DecisionOptions } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptPlace, PromptProps } from "./decisionPrompts.tsx";
import { TAP_A_CARD, TAP_A_COUNTRY } from "./promptChoices.tsx";
import { testCountryName } from "./test/promptProps.ts";
import { buttonsOf } from "./testMode/promptTree.ts";

const play: DecisionOptions = { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: [] } };
const decision = (kind: Decision["kind"], options: DecisionOptions): Decision => ({
  id: "d1",
  side: "lio",
  kind,
  options,
});

const propsFor = (d: Decision, place: PromptPlace | undefined, sent?: AnswerValue[]): PromptProps => ({
  decision: d,
  hand: ["a", "b", "c"],
  known: ["x", "y"],
  label: (card) => `Card ${card}`,
  country: testCountryName,
  affiliation: (card) => (card === "b" ? "sae" : "lio"),
  stack: [],
  question: () => undefined,
  ...(sent ? { onAnswer: (v: AnswerValue) => sent.push(v) } : {}),
  ...(place === undefined ? {} : { place }),
});

/** The button texts a prompt draws in `place`, and the answers they send when each is pressed. */
function drawn(d: Decision, place: PromptPlace | undefined) {
  const sent: AnswerValue[] = [];
  const buttons = buttonsOf(createElement(decisionPrompts[d.kind], propsFor(d, place, sent)));
  for (const b of buttons) b.click();
  return { texts: buttons.map((b) => b.text), sent };
}
const html = (d: Decision, place: PromptPlace | undefined, answerable = true): string =>
  renderToString(createElement(decisionPrompts[d.kind], propsFor(d, place, answerable ? [] : undefined)));

describe("a play (playCardAs)", () => {
  const d = decision("playCardAs", play);
  it("puts each card's play buttons on that card, with today's wording", () => {
    expect(drawn(d, { card: "a" })).toEqual({
      texts: ["Card a: event", "Card a: points"],
      sent: [
        { kind: "playCardAs", card: "a", as: "event" },
        { kind: "playCardAs", card: "a", as: "points" },
      ],
    });
    expect(drawn(d, { card: "b" }).texts).toEqual(["Card b: points"]);
  });
  it("puts the question in the thin banner with a hint to tap a card, and no card buttons anywhere else", () => {
    const thin = html(d, "thin");
    expect(thin).toContain("LIO: play a card for its event or its points");
    expect(thin).toContain(TAP_A_CARD);
    expect(drawn(d, "thin").texts).toEqual([]);
    expect(html(d, "banner")).toBe("");
  });
  it("names the lifted card's buttons by the question in the thin banner, so the words show once", () => {
    const card = html(d, { card: "a" });
    expect(card).toContain('aria-labelledby="decision-d1-question"');
    expect(card).not.toContain("play a card for its event");
  });
  it("draws nothing on a card that has no play", () => {
    const none = decision("playCardAs", { from: "hand", uses: { own: [], rival: ["points"], neutral: [] } });
    expect(html(none, { card: "a" })).toBe("");
  });
  it("draws every choice in one place when no place is given, as before the strip", () => {
    expect(drawn(d, undefined).texts).toEqual([
      "Card a: event",
      "Card a: points",
      "Card b: points",
      "Card c: event",
      "Card c: points",
    ]);
  });
});

describe("the other card decisions", () => {
  it("extraPlay: the plays go on the cards and Pass stays in the decision's region", () => {
    const d = decision("extraPlay", play);
    expect(drawn(d, "banner").texts).toEqual(["Pass"]);
    expect(drawn(d, { card: "c" }).texts).toEqual(["Card c: event", "Card c: points"]);
  });
  it("chooseCard: each card's pick is on that card", () => {
    const d = decision("chooseCard", { from: "hand" });
    expect(drawn(d, { card: "b" })).toEqual({ texts: ["Card b"], sent: [{ kind: "chooseCard", card: "b" }] });
    expect(drawn(d, "banner").texts).toEqual([]);
    expect(html(d, "thin")).toContain("LIO: pick an opening card");
  });
  it("discardCards from the hand: each set is on every card in it", () => {
    const d = decision("discardCards", { from: "hand", count: 2 });
    expect(drawn(d, { card: "a" }).texts).toEqual(["Discard Card a, Card b", "Discard Card a, Card c"]);
    expect(drawn(d, { card: "c" })).toEqual({
      texts: ["Discard Card a, Card c", "Discard Card b, Card c"],
      sent: [
        { kind: "discardCards", cards: ["a", "c"] },
        { kind: "discardCards", cards: ["b", "c"] },
      ],
    });
    expect(drawn(d, "banner").texts).toEqual([]);
  });
  it("discardCards from the rival's hand: those cards are not in the strip, so the choices stay in the region", () => {
    const d = decision("discardCards", { from: "rivalHand", count: 1 });
    expect(drawn(d, "banner").texts).toEqual(["Discard Card x", "Discard Card y"]);
    expect(html(d, "banner")).not.toContain(TAP_A_CARD);
    expect(html(d, { card: "a" })).toBe("");
  });
});

describe("decisions that use no card", () => {
  it.each([
    [decision("yesNo", {}), ["Yes", "No"]],
    [decision("rivalEventOrder", {}), ["Before the points", "After the points"]],
  ])("%#: keep every choice in the decision's region, with no hint, and draw nothing on a card", (d, texts) => {
    expect(drawn(d, "banner").texts).toEqual(texts);
    expect(html(d, "banner")).not.toContain(TAP_A_CARD);
    expect(html(d, { card: "a" })).toBe("");
  });
});

describe("decisions that name countries (L7, #487): the countries are tapped on the map", () => {
  const menu = { points: 2, actions: ["place", "intervene", "realign"], targets: ["ukraine"] } as const;
  it.each([
    [decision("placeInfluence", { points: 2, countries: ["ukraine", "chile"] }), []],
    [
      decision("chooseAction", { ...menu, actions: [...menu.actions], targets: [...menu.targets] }),
      ["Place influence", "Realign"],
    ],
    [decision("realign", { attempts: 2, targets: ["ukraine"] }), ["Stop realigning"]],
  ])("%#: the thin banner asks with a hint to tap a glowing country; the region keeps the others", (d, texts) => {
    expect(drawn(d, "banner").texts).toEqual(texts);
    const thin = html(d, "thin");
    expect(thin).toContain(TAP_A_COUNTRY);
    expect(thin).not.toContain(TAP_A_CARD);
    expect(thin + html(d, "banner")).not.toMatch(/(Place|Intervene|Realign) in /);
    expect(html(d, { card: "a" })).toBe("");
  });
  it("draws the country choices, by name, when no place is given and when read-only", () => {
    const d = decision("placeInfluence", { points: 2, countries: ["ukraine", "chile"] });
    expect(drawn(d, undefined).texts).toEqual(["Place in Ukraine", "Place in Chile"]);
    const readOnly = html(d, "banner", false);
    expect(readOnly).toContain("<li>Place in Ukraine</li><li>Place in Chile</li>");
    expect(readOnly).not.toContain(TAP_A_COUNTRY);
  });
});

describe("a read-only prompt", () => {
  it("lists every choice as text in the decision's region and nothing on a card, as there is nothing to tap", () => {
    const d = decision("playCardAs", play);
    const banner = html(d, "banner", false);
    expect(banner).toContain("<li>Card a: event</li>");
    expect(banner).not.toContain(TAP_A_CARD);
    expect(html(d, { card: "a" }, false)).toBe("");
  });
});
