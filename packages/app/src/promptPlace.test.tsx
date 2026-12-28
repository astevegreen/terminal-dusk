// Where a prompt draws its choices (L6, #486): the choices that use a card in the hand go on that card when it is
// lifted from the hand strip, the question goes in the thin banner (#770), and the decision's own region keeps every
// other choice.
import { createElement } from "react";
import type { AnswerValue, Decision, DecisionOptions } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import type { PromptPlace, PromptProps } from "./decisionPrompts.tsx";
import { CardInPlayFolded, ON_CARD_IN_PLAY, TAP_A_CARD, TAP_A_COUNTRY } from "./promptChoices.tsx";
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
  it("puts each card's play buttons on that card, named for what they do (#775)", () => {
    expect(drawn(d, { card: "a" })).toEqual({
      texts: ["Play the event", "Play for its points"],
      sent: [
        { kind: "playCardAs", card: "a", as: "event" },
        { kind: "playCardAs", card: "a", as: "points" },
      ],
    });
    // Card b is SAE's, so LIO plays it for the points only; its event happens unless the points go to the tech race
    // (#1083: the engine drops the event only then, and only after Points first).
    expect(drawn(d, { card: "b" }).texts).toEqual(["Play for its points (SAE's event happens unless you tech race)"]);
  });
  it("says each card's points as its label gives them: own, rival and neutral cards (#775)", () => {
    const uses = decision("playCardAs", {
      from: "hand",
      uses: { own: ["event", "points"], rival: ["points"], neutral: ["event", "points"] },
    });
    const props = (card: string): PromptProps => ({
      ...propsFor(uses, { card }, []),
      hand: ["own", "rival", "neutral"],
      affiliation: (c) => ({ own: "lio", rival: "sae", neutral: "neutral" })[c] as "lio" | "sae" | "neutral",
      points: (c) => ({ own: 3, rival: 1, neutral: 2 })[c],
    });
    const texts = (card: string) =>
      buttonsOf(createElement(decisionPrompts.playCardAs, props(card))).map((b) => b.text);
    expect(texts("own")).toEqual(["Play the event", "Play for 3 points"]);
    expect(texts("rival")).toEqual(["Play for 1 point (SAE's event happens unless you tech race)"]);
    expect(texts("neutral")).toEqual(["Play the event", "Play for 2 points"]);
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
    expect(drawn(d, { card: "c" }).texts).toEqual(["Play the event", "Play for its points"]);
  });
  it("chooseCard: each card's pick is on that card, as Choose this card", () => {
    const d = decision("chooseCard", { from: "hand" });
    expect(drawn(d, { card: "b" })).toEqual({ texts: ["Choose this card"], sent: [{ kind: "chooseCard", card: "b" }] });
    expect(drawn(d, "banner").texts).toEqual([]);
    expect(html(d, "thin")).toContain("LIO: pick a lead card");
  });
  it("discardCards from the hand: a single card is Discard this card", () => {
    const d = decision("discardCards", { from: "hand", count: 1 });
    expect(drawn(d, { card: "b" })).toEqual({
      texts: ["Discard this card"],
      sent: [{ kind: "discardCards", cards: ["b"] }],
    });
  });
  it("discardCards from the hand: each set is on every card in it, as Discard A and B", () => {
    const d = decision("discardCards", { from: "hand", count: 2 });
    expect(drawn(d, { card: "a" }).texts).toEqual(["Discard Card a and Card b", "Discard Card a and Card c"]);
    expect(drawn(d, { card: "c" })).toEqual({
      texts: ["Discard Card a and Card c", "Discard Card b and Card c"],
      sent: [
        { kind: "discardCards", cards: ["a", "c"] },
        { kind: "discardCards", cards: ["b", "c"] },
      ],
    });
    expect(drawn(d, "banner").texts).toEqual([]);
  });
  it("discardCards from the rival's hand: those cards are not in the strip, so they are chips on the decision card", () => {
    const d = decision("discardCards", { from: "rivalHand", count: 1 });
    // The chips and Discard are one stateful part (rivalDiscard.tsx), which the walker steps over; its taps are
    // tested in rivalDiscard.dom.test.tsx and decisionCard.e2e.ts.
    expect(drawn(d, "banner").texts).toEqual([]);
    const card = html(d, "banner");
    expect(card).toContain('class="decision-chip"');
    expect(card).toMatch(/>Card x<[^]*>Card y<[^]*>Discard</);
    expect(card).not.toContain(TAP_A_CARD);
    expect(html(d, { card: "a" })).toBe("");
  });
});

describe("decisions that use no card", () => {
  it.each([
    [decision("yesNo", {}), ["Yes", "No"]],
    [decision("rivalEventOrder", {}), ["Event first", "Points first"]],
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

describe("the card in play (#775): the decisions after a play go on the played card", () => {
  const menu = decision("chooseAction", {
    points: 2,
    actions: ["place", "intervene", "realign", "techRace", "pass"],
    targets: ["ukraine"],
  });
  /** The prompt with card x in play and the "Intervene" step at `on`, recording each step it is set to. */
  function onPlayed(d: Decision, place: PromptPlace | undefined, on = false) {
    const sent: AnswerValue[] = [];
    const steps: boolean[] = [];
    const props = { ...propsFor(d, place, sent), played: "x", intervene: { on, set: (v: boolean) => steps.push(v) } };
    const buttons = buttonsOf(createElement(decisionPrompts[d.kind], props));
    for (const b of buttons) b.click();
    return { texts: buttons.map((b) => b.text), sent, steps };
  }

  it("rivalEventOrder: Event first and Points first on the played card, nothing in the decision's region", () => {
    const d = decision("rivalEventOrder", {});
    expect(onPlayed(d, { card: "x" })).toEqual({
      texts: ["Event first", "Points first"],
      sent: [
        { kind: "rivalEventOrder", event: "before" },
        { kind: "rivalEventOrder", event: "after" },
      ],
      steps: [],
    });
    expect(onPlayed(d, "banner").texts).toEqual([]);
  });

  it("chooseAction: each action named for what it does, on the played card; Intervene sends nothing", () => {
    expect(onPlayed(menu, { card: "x" })).toEqual({
      texts: ["Place influence", "Intervene", "Realign", "Tech race", "Leave the points unspent"],
      sent: [
        { kind: "chooseAction", action: "place" },
        { kind: "chooseAction", action: "realign" },
        { kind: "chooseAction", action: "techRace" },
        { kind: "chooseAction", action: "pass" },
      ],
      steps: [true],
    });
    expect(onPlayed(menu, "banner").texts).toEqual([]);
    expect(onPlayed(menu, { card: "a" }).texts).toEqual([]);
  });

  it("after Intervene, the countries are choices tapped on the map, not buttons on the card", () => {
    expect(onPlayed(menu, { card: "x" }, true).texts).not.toContain("Intervene in Ukraine");
    expect(onPlayed(menu, "thin", true).texts).not.toContain("Intervene in Ukraine");
    // With no place given (the test screens and a screen reader's full list), they are listed by name.
    const listed = onPlayed(menu, undefined, true);
    expect(listed.texts).toContain("Intervene in Ukraine");
    expect(listed.sent).toContainEqual({ kind: "chooseAction", action: "intervene", country: "ukraine" });
  });

  it("asks in the thin banner with no hint to tap a card: the card in play is open already", () => {
    const props = (d: Decision) => ({
      ...propsFor(d, "thin", []),
      played: "x",
      intervene: { on: false, set: () => {} },
    });
    const thin = renderToString(createElement(decisionPrompts.chooseAction, props(menu)));
    expect(thin).toContain("LIO: spend all 2 points on one action");
    expect(thin).not.toContain(TAP_A_CARD);
    // Open, the card shows its choices, so the question keeps its one line with no hint.
    expect(thin).not.toContain(ON_CARD_IN_PLAY);
    // Folded by the player (a tap on a country's box), the banner says where the choices are (playtest round 1).
    const folded = renderToString(
      createElement(
        CardInPlayFolded.Provider,
        { value: true },
        createElement(decisionPrompts.chooseAction, props(menu)),
      ),
    );
    expect(folded).toContain(ON_CARD_IN_PLAY);
    const order = decision("rivalEventOrder", {});
    expect(renderToString(createElement(decisionPrompts.rivalEventOrder, props(order)))).not.toContain(TAP_A_CARD);
  });

  it("Intervene is not offered when no country can be intervened in", () => {
    const none = decision("chooseAction", { points: 2, actions: ["place", "intervene"], targets: [] });
    expect(onPlayed(none, { card: "x" }).texts).not.toContain("Intervene");
  });
});
