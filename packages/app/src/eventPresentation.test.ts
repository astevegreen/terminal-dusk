import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { GameNames } from "./displayText.ts";
import { beatOf, logLine } from "./eventPresentation.ts";
import { testCountryName } from "./test/promptProps.ts";

/**
 * Test names: a card reads "Card C7"; only era2 has a name, as the status bar would show it; a country reads as its
 * id with a capital letter, so a line that printed the id would be caught (L7, #487).
 */
const NAMES: GameNames = {
  card: (id) => `Card ${id.toUpperCase()}`,
  era: (era) => (era === "era2" ? "Era 2 (2001–2008)" : era),
  region: (id) => (id === "europe" ? "Europe" : id),
  country: testCountryName,
};
const say = (event: GameEvent): string => logLine(event, NAMES);

describe("eventPresentation", () => {
  it("logs a tech race attempt's draw, bonus and move, or that the marker stayed", () => {
    const attempt = {
      kind: "techRaceAttempted",
      visibility: "public",
      side: "lio",
      card: "l2",
      points: 4,
      cost: 1,
    } as const;
    expect(say({ ...attempt, draw: 3, bonus: 1, from: 0, to: -1, first: true })).toBe(
      "LIO's tech race attempt with Card L2 draws 3 +1: the marker moves from even to LIO 1.",
    );
    expect(say({ ...attempt, side: "sae", draw: 5, bonus: 0, from: -1, to: 0, first: false })).toBe(
      "SAE's tech race attempt with Card L2 draws 5: the marker moves from LIO 1 to even.",
    );
    expect(say({ ...attempt, draw: 2, bonus: 0, from: 0, to: 0, first: false })).toBe(
      "LIO's tech race attempt with Card L2 draws 2: no move.",
    );
  });
  it("logs a side excused from Credibility with what it spent, what was owed and why it owes nothing (#1140)", () => {
    const excused = { kind: "credibilityExcused", visibility: "public", side: "sae", spent: 1, required: 2 } as const;
    expect(say({ ...excused, reason: "standIn" })).toBe(
      "Credibility: SAE spent 1 on interventions this turn, short of 2, but owes nothing: the game played its turn for it.",
    );
    expect(say({ ...excused, reason: "noTarget" })).toBe(
      "Credibility: SAE spent 1 on interventions this turn, short of 2, but owes nothing: it had no chance to intervene all turn.",
    );
    expect(beatOf({ ...excused, reason: "noTarget" })).toBe(0);
  });

  it("logs an era scoring the cap held back: its cap and what the scoring was worth (#1096)", () => {
    expect(say({ kind: "scoringCapped", visibility: "public", cap: 10, worth: 13 })).toBe(
      "Era scoring capped at 10: it was worth 13 steps towards SAE, and the score track moves at most 10 in one era's scoring.",
    );
    expect(say({ kind: "scoringCapped", visibility: "public", cap: 10, worth: -11 })).toBe(
      "Era scoring capped at 10: it was worth 11 steps towards LIO, and the score track moves at most 10 in one era's scoring.",
    );
  });

  it("logs a played card by name, by who played it and how (#890): its event or its points", () => {
    const play = { kind: "cardPlayed", visibility: "public", side: "sae", card: "s4" } as const;
    expect(say({ ...play, as: "event" })).toBe("SAE played Card S4 for its event.");
    expect(say({ ...play, as: "points" })).toBe("SAE played Card S4 for its points.");
  });
  it("logs a drawn card by its name for the side that drew it", () => {
    const line = say({
      kind: "cardDrawn",
      visibility: "lio",
      side: "lio",
      card: "c7",
      publicForm: { kind: "cardDrawnHidden", visibility: "public", side: "lio" },
    });
    expect(line).toBe("LIO drew Card C7.");
  });
  it("logs the lead cards in resolve order, each with who picked it", () => {
    const picks = [
      { card: "c9", by: "sae" },
      { card: "c3", by: "lio" },
    ] as const;
    expect(say({ kind: "openingRevealed", visibility: "public", picks: [picks[0], picks[1]] })).toBe(
      "Lead cards: SAE picked Card C9, then LIO picked Card C3.",
    );
  });
  it("logs a hidden draw without any card", () => {
    const line = say({ kind: "cardDrawnHidden", visibility: "public", side: "sae" });
    expect(line).toBe("SAE drew a card.");
  });
  it("logs a shown hand with its cards for the side that saw it", () => {
    const line = say({
      kind: "handRevealed",
      visibility: "lio",
      side: "sae",
      cards: ["s2", "n2"],
      publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
    });
    expect(line).toBe("SAE's hand was shown to you: Card S2, Card N2.");
  });
  it("logs a shown hand to everyone else with how many cards, never which", () => {
    const line = say({
      kind: "handRevealedHidden",
      visibility: "public",
      side: "sae",
      cards: 2,
    });
    expect(line).toBe("SAE's hand of 2 cards was shown to the other side.");
  });
  it("logs a discard with its cards in hand order", () => {
    const line = say({
      kind: "cardsDiscarded",
      visibility: "public",
      side: "lio",
      by: "lio",
      cards: ["l2", "n1"],
    });
    expect(line).toBe("LIO discarded Card L2, Card N1.");
  });
  it("logs a discard from an empty hand as no cards", () => {
    const line = say({
      kind: "cardsDiscarded",
      visibility: "public",
      side: "sae",
      by: "sae",
      cards: [],
    });
    expect(line).toBe("SAE discarded no cards.");
  });
  it("logs a passed play with the side that had no card left", () => {
    expect(say({ kind: "playPassed", visibility: "public", side: "lio" })).toBe("LIO has no card left and passes.");
    expect(say({ kind: "playPassed", visibility: "public", side: "sae" })).toBe("SAE has no card left and passes.");
  });
  it("logs a marker with its label, and its value when it has one", () => {
    expect(say({ kind: "marker", visibility: "public", label: "item", value: "a" })).toBe("Marker item: a.");
    expect(say({ kind: "marker", visibility: "public", label: "done" })).toBe("Marker done.");
  });
  it("logs a lasting marker by its name, as its card's 'Lasting: <Name>' writes it (#920)", () => {
    const set: GameEvent = { kind: "marker", visibility: "public", label: "one country, two systems", lasting: true };
    expect(say(set)).toBe("Lasting: One country, two systems.");
  });
  it("gives a lasting marker a beat of its own, and a plain marker none (#920)", () => {
    expect(beatOf({ kind: "marker", visibility: "public", label: "proxy war", lasting: true })).toBe(1);
    expect(beatOf({ kind: "marker", visibility: "public", label: "done" })).toBe(0);
    expect(beatOf({ kind: "playPassed", visibility: "public", side: "lio" })).toBe(1);
    expect(beatOf({ kind: "cardDrawnHidden", visibility: "public", side: "lio" })).toBe(0);
  });
  it("logs points as the side has them to spend, before it has chosen what on", () => {
    const line = say({
      kind: "pointsSpent",
      visibility: "public",
      side: "sae",
      amount: 3,
    });
    expect(line).toBe("SAE has 3 points to spend.");
  });
  it("logs 1 point to spend as 1 point, not 1 points (#1077)", () => {
    const spent = (amount: number): string => say({ kind: "pointsSpent", visibility: "public", side: "lio", amount });
    expect(spent(1)).toBe("LIO has 1 point to spend.");
    expect(spent(2)).toBe("LIO has 2 points to spend.");
  });
  it("logs a placed influence with the side, the country and its cost of 1 point", () => {
    const line = say({
      kind: "influencePlaced",
      visibility: "public",
      side: "lio",
      country: "alpha",
      cost: 1,
    });
    expect(line).toBe("LIO placed 1 influence in Alpha for 1 point.");
  });
  it("logs a placed influence that cost 2 points in a rival-controlled country", () => {
    const line = say({
      kind: "influencePlaced",
      visibility: "public",
      side: "sae",
      country: "charlie",
      cost: 2,
    });
    expect(line).toBe("SAE placed 1 influence in Charlie for 2 points.");
  });
  it("logs a realignment with the side, the country, both totals and what the loser lost", () => {
    const line = say({
      kind: "realigned",
      visibility: "public",
      side: "lio",
      country: "delta",
      totals: { lio: 6, sae: 4 },
      loser: "sae",
      removed: 2,
    });
    expect(line).toBe("LIO realigned in Delta: LIO 6, SAE 4. SAE lost 2 influence.");
  });
  it("says a side with no influence there had none to lose, never that it lost 0 (playtest round 5)", () => {
    const line = say({
      kind: "realigned",
      visibility: "public",
      side: "sae",
      country: "delta",
      totals: { lio: 6, sae: 4 },
      loser: "sae",
      removed: 0,
    });
    expect(line).toBe("SAE realigned in Delta: LIO 6, SAE 4. SAE had no influence there to lose.");
  });
  it("logs a tied realignment as changing nothing", () => {
    const line = say({
      kind: "realigned",
      visibility: "public",
      side: "sae",
      country: "charlie",
      totals: { lio: 4, sae: 4 },
      loser: null,
      removed: 0,
    });
    expect(line).toBe("SAE realigned in Charlie: LIO 4, SAE 4. A tie: nothing changed.");
  });
  it("logs an intervention with its draw, points, stability, result and the influence it moved (R16b)", () => {
    const base = { kind: "intervened", visibility: "public", side: "lio", country: "echo", stability: 1 } as const;
    expect(say({ ...base, points: 2, draw: 4, result: 4, removed: 3, added: 1 })).toBe(
      "LIO intervened in Echo: draw 4 + 2 points - 2 x stability 1 = 4; removed 3 rival influence, added 1 own.",
    );
    expect(say({ ...base, points: 1, draw: 1, result: 0, removed: 0, added: 0 })).toBe(
      "LIO intervened in Echo: draw 1 + 1 point - 2 x stability 1 = 0; no change.",
    );
  });
  it("logs a reshuffled draw pile with how many cards it got back, never which", () => {
    const line = say({
      kind: "drawPileReshuffled",
      visibility: "public",
      cards: 12,
    });
    expect(line).toBe("The draw pile ran out: 12 discarded cards were shuffled into a new one.");
  });
  it("logs a new era with its shown name and the number of cards added, never which cards", () => {
    const line = say({
      kind: "eraStarted",
      visibility: "public",
      era: "era2",
      cardsAdded: 4,
    });
    expect(line).toBe("Era 2 (2001–2008) started: 4 cards shuffled into the draw pile.");
  });
  it("logs a contingency draw with the deck it came from and the number drawn", () => {
    const line = say({
      kind: "contingencyDrawn",
      visibility: "public",
      deck: "lio",
      value: 4,
    });
    expect(line).toBe("A contingency was drawn from the LIO Contingency deck: 4.");
  });
  it("logs a World deck draw as coming from the World deck", () => {
    const line = say({
      kind: "contingencyDrawn",
      visibility: "public",
      deck: "world",
      value: 2,
    });
    expect(line).toBe("A contingency was drawn from the World deck: 2.");
  });
  it("logs a World deck draw that replaced a side's deck with why: the other side played that side's card (#923)", () => {
    const line = say({
      kind: "contingencyDrawn",
      visibility: "public",
      deck: "world",
      value: 2,
      insteadOf: "sae",
    });
    expect(line).toBe("A contingency was drawn from the World deck, because LIO played SAE's card: 2.");
  });
  it("logs a reshuffle with the deck that was shuffled back together", () => {
    const line = say({
      kind: "contingencyDeckReshuffled",
      visibility: "public",
      deck: "sae",
    });
    expect(line).toBe("SAE's Contingency deck was shuffled back together.");
  });
  it("logs a World deck reshuffle", () => {
    const line = say({
      kind: "contingencyDeckReshuffled",
      visibility: "public",
      deck: "world",
    });
    expect(line).toBe("The World deck was shuffled back together.");
  });
  it("logs a marker holding a drawn number as that number", () => {
    expect(say({ kind: "marker", visibility: "public", label: "drew", value: 5 })).toBe("Marker drew: 5.");
  });
  it("logs a marker holding both sides' answers as each side's yes or no, in SIDES order", () => {
    const value = { sae: false, lio: true };
    expect(say({ kind: "marker", visibility: "public", label: "pick", value })).toBe("Marker pick: LIO yes, SAE no.");
  });
  it("logs a new modifier with the card that made it, its change and how long it lasts", () => {
    const line = say({
      kind: "modifierStarted",
      visibility: "public",
      source: "c4",
      mod: { hook: "opsValue", side: "both", add: -1, min: 1 },
      expires: { kind: "turnEnd", turn: 2 },
    });
    expect(line).toBe("Card C4: each spend by either side is worth 1 less (never below 1), until the end of the turn.");
  });
  it("logs a modifier's end with the card that made it and its change", () => {
    const line = say({
      kind: "modifierEnded",
      visibility: "public",
      source: "c4",
      mod: { hook: "opsValue", side: "sae", add: 2 },
    });
    expect(line).toBe("Card C4's change ended: each spend by SAE is worth 2 more.");
  });
  it("logs a modifier without a minimum with just its change", () => {
    const line = say({
      kind: "modifierEnded",
      visibility: "public",
      source: "c4",
      mod: { hook: "opsValue", side: "lio", add: -2 },
    });
    expect(line).toBe("Card C4's change ended: each spend by LIO is worth 2 less.");
  });
  it("logs a rising escalationChanged as a rise to its new value", () => {
    const line = say({
      kind: "escalationChanged",
      visibility: "public",
      from: 3,
      to: 4,
    });
    expect(line).toBe("Escalation rises to 4.");
  });
  it("logs a falling escalationChanged as a fall, not a rise", () => {
    const line = say({
      kind: "escalationChanged",
      visibility: "public",
      from: 2,
      to: 1,
    });
    expect(line).toBe("Escalation falls to 1.");
  });
  it("logs a crisis drop from 6 to 3 as a fall", () => {
    const line = say({
      kind: "escalationChanged",
      visibility: "public",
      from: 6,
      to: 3,
    });
    expect(line).toBe("Escalation falls to 3.");
  });
  it("logs an escalationCrisis with the side that caused it, and the number it drew, leaving the result to the lines after it", () => {
    const line = say({
      kind: "escalationCrisis",
      visibility: "public",
      side: "sae",
      value: 5,
    });
    expect(line).toBe("Crisis: SAE draws 5. The lines that follow show the result.");
  });
  it("logs a regionScored with the region and each side's points", () => {
    expect(say({ kind: "regionScored", visibility: "public", region: "europe", lio: 5, sae: 1 })).toBe(
      "Era scoring, Europe: LIO 5, SAE 1.",
    );
  });
  it.each([
    [-3, "SAE 1", "LIO 3"],
    [2, "SAE 1", "SAE 2"],
    [0, "SAE 1", "even"],
  ])("logs a scoreChanged to %i as from and to, each as the side the track leans towards", (to, was, text) => {
    expect(say({ kind: "scoreChanged", visibility: "public", from: 1, to })).toBe(
      `The score track moves from ${was} to ${text}.`,
    );
  });
  it.each([
    ["triggerSet", "cardPlayed", "Card C4 set a reaction whenever a card is played this turn."],
    ["triggerSet", "turnEnd", "Card C4 set a reaction at the end of this turn."],
    ["triggerFired", "cardPlayed", "Card C4's reaction ran (whenever a card is played this turn)."],
    ["triggerFired", "turnEnd", "Card C4's reaction ran (at the end of this turn)."],
    ["triggerEnded", "cardPlayed", "Card C4's reaction ended (whenever a card is played this turn)."],
  ] as const)("logs %s for a %s trigger with the card that set it and its hook", (kind, hook, expected) => {
    expect(say({ kind, visibility: "public", source: "c4", hook } as never)).toBe(expected);
  });
  it("logs an era the names do not know by its id, as it is", () => {
    expect(say({ kind: "eraStarted", visibility: "public", era: "late", cardsAdded: 2 })).toBe(
      "late started: 2 cards shuffled into the draw pile.",
    );
  });
});
