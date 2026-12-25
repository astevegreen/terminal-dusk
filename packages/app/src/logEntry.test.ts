// The log's card names (#775): a log line in parts, so each card its text names can be a button that opens the card.
// The parts read exactly as the plain line, and name exactly the cards the line names: a hidden draw names none.
import type { CardId, EventKind, GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { GameNames } from "./displayText.ts";
import { lineText, logEntry, logLine } from "./eventPresentation.ts";
import type { LogEntry } from "./eventPresentation.ts";
import { testCountryName } from "./test/promptProps.ts";

const NAMES: GameNames = {
  card: (id) => `Card ${id.toUpperCase()}`,
  era: (era) => (era === "era2" ? "Era 2 (2001–2008)" : era),
  region: (id) => (id === "europe" ? "Europe" : id),
  country: testCountryName,
};

const mod = { hook: "opsValue", side: "both", add: -1, min: 1 } as const;

/** One event of every kind: a kind missing here fails the type check. */
const EVERY: { [K in EventKind]: Extract<GameEvent, { kind: K }> } = {
  cardDrawn: {
    kind: "cardDrawn",
    visibility: "lio",
    side: "lio",
    card: "c7",
    publicForm: { kind: "cardDrawnHidden", visibility: "public", side: "lio" },
  },
  cardDrawnHidden: { kind: "cardDrawnHidden", visibility: "public", side: "sae" },
  marker: { kind: "marker", visibility: "public", label: "Oil shock", value: 3 },
  pointsSpent: { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 },
  influencePlaced: { kind: "influencePlaced", visibility: "public", side: "lio", country: "cuba", cost: 2 },
  influenceChanged: {
    kind: "influenceChanged",
    visibility: "public",
    side: "sae",
    country: "ukraine",
    change: -2,
    source: "l1",
    by: "lio",
  },
  realigned: {
    kind: "realigned",
    visibility: "public",
    side: "sae",
    country: "poland",
    totals: { lio: 3, sae: 5 },
    loser: "lio",
    removed: 2,
  },
  intervened: {
    kind: "intervened",
    visibility: "public",
    side: "lio",
    country: "iran",
    stability: 3,
    points: 2,
    draw: 4,
    result: 0,
    removed: 0,
    added: 0,
  },
  drawPileReshuffled: { kind: "drawPileReshuffled", visibility: "public", cards: 12 },
  eraStarted: { kind: "eraStarted", visibility: "public", era: "era2", cardsAdded: 20 },
  eraEventStarted: { kind: "eraEventStarted", visibility: "public", era: "era2", event: "x1" },
  openingBid: { kind: "openingBid", visibility: "public", lio: 5, sae: 3, winner: "lio" },
  openingOrderChosen: { kind: "openingOrderChosen", visibility: "public", side: "lio", first: "sae" },
  openingRevealed: {
    kind: "openingRevealed",
    visibility: "public",
    picks: [
      { card: "o1", by: "sae" },
      { card: "o2", by: "lio" },
    ],
  },
  contingencyDrawn: { kind: "contingencyDrawn", visibility: "public", deck: "world", value: 2 },
  abilityRedraw: { kind: "abilityRedraw", visibility: "public", side: "lio", deck: "lio", setAside: 1 },
  abilityReady: { kind: "abilityReady", visibility: "public", side: "sae" },
  abilityBonus: { kind: "abilityBonus", visibility: "public", side: "sae", amount: 1 },
  contingencyDeckReshuffled: { kind: "contingencyDeckReshuffled", visibility: "public", deck: "sae" },
  modifierStarted: {
    kind: "modifierStarted",
    visibility: "public",
    source: "m1",
    mod,
    expires: { kind: "turnEnd", turn: 3 },
  },
  modifierEnded: { kind: "modifierEnded", visibility: "public", source: "m2", mod },
  triggerSet: { kind: "triggerSet", visibility: "public", source: "t1", hook: "cardPlayed" },
  triggerFired: { kind: "triggerFired", visibility: "public", source: "t2", hook: "turnEnd" },
  triggerEnded: { kind: "triggerEnded", visibility: "public", source: "t3", hook: "cardPlayed" },
  handRevealed: {
    kind: "handRevealed",
    visibility: "lio",
    side: "sae",
    cards: ["s2", "n2"],
    publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
  },
  handRevealedHidden: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 2 },
  cardsDiscarded: { kind: "cardsDiscarded", visibility: "public", side: "lio", by: "lio", cards: ["a1", "b2", "a1"] },
  playPassed: { kind: "playPassed", visibility: "public", side: "lio" },
  escalationChanged: { kind: "escalationChanged", visibility: "public", from: 2, to: 3 },
  escalationCrisis: { kind: "escalationCrisis", visibility: "public", side: "sae", value: 4 },
  regionScored: { kind: "regionScored", visibility: "public", region: "europe", lio: 4, sae: 1 },
  scoreChanged: { kind: "scoreChanged", visibility: "public", from: 0, to: -3 },
  cardPlayed: { kind: "cardPlayed", visibility: "public", side: "sae", card: "p1", as: "points" },
  techRaceAttempted: {
    kind: "techRaceAttempted",
    visibility: "public",
    side: "lio",
    card: "r1",
    points: 4,
    cost: 1,
    draw: 3,
    bonus: 1,
    from: 0,
    to: -1,
    first: true,
  },
  credibilityGap: { kind: "credibilityGap", visibility: "public", side: "sae", spent: 1, required: 3 },
  credibilityExcused: {
    kind: "credibilityExcused",
    visibility: "public",
    side: "lio",
    reason: "noTarget",
    spent: 0,
    required: 2,
  },
  scoringCapped: { kind: "scoringCapped", visibility: "public", cap: 10, worth: 12 },
};

/** The cards each fixture's line names, in the order it names them; every kind not here names none. */
const NAMED: Partial<Record<EventKind, CardId[]>> = {
  cardDrawn: ["c7"],
  cardPlayed: ["p1"],
  techRaceAttempted: ["r1"],
  openingRevealed: ["o1", "o2"],
  modifierStarted: ["m1"],
  modifierEnded: ["m2"],
  triggerSet: ["t1"],
  triggerFired: ["t2"],
  triggerEnded: ["t3"],
  handRevealed: ["s2", "n2"],
  cardsDiscarded: ["a1", "b2", "a1"],
  // No card, but named as one, as the source of what it does is.
  eraEventStarted: ["x1"],
};

const cardsOf = (entry: LogEntry): CardId[] =>
  entry.parts.flatMap((part) => (typeof part === "string" ? [] : [part.card]));
const read = (entry: LogEntry): string =>
  entry.parts.map((part) => (typeof part === "string" ? part : part.name)).join("");

describe("logEntry: a log line in parts, naming its cards", () => {
  for (const [kind, event] of Object.entries(EVERY) as [EventKind, GameEvent][]) {
    it(`${kind}: reads as the plain line and names exactly the cards that line names`, () => {
      const entry = logEntry(event, NAMES);
      expect(entry.text).toBe(logLine(event, NAMES));
      expect(read(entry)).toBe(entry.text);
      expect(cardsOf(entry)).toEqual(NAMED[kind] ?? []);
      for (const part of entry.parts) if (typeof part !== "string") expect(part.name).toBe(NAMES.card(part.card));
      expect(entry.parts.every((part) => part !== "")).toBe(true);
    });
  }

  it("a hidden draw, and a hand shown to the other side, name no card", () => {
    expect(logEntry(EVERY.cardDrawnHidden, NAMES)).toEqual({
      text: "SAE drew a card.",
      parts: ["SAE drew a card."],
    });
    // A draw's side is who drew, not who acted: the line names no actor, so it never starts a group in the log.
    expect(logEntry(EVERY.handRevealedHidden, NAMES)).not.toHaveProperty("side");
    expect(logEntry(EVERY.pointsSpent, NAMES)).toHaveProperty("side", "sae");
    expect(cardsOf(logEntry(EVERY.handRevealedHidden, NAMES))).toEqual([]);
  });

  it("splits a drawn card's line around its name", () => {
    expect(logEntry(EVERY.cardDrawn, NAMES).parts).toEqual(["LIO drew ", { card: "c7", name: "Card C7" }, "."]);
  });

  it("a line that starts with a card's name has no empty text before it", () => {
    expect(logEntry(EVERY.triggerSet, NAMES).parts[0]).toEqual({ card: "t1", name: "Card T1" });
  });

  it("an empty discard names no card", () => {
    const entry = logEntry({ ...EVERY.cardsDiscarded, cards: [] }, NAMES);
    expect(entry.text).toBe("LIO discarded no cards.");
    expect(cardsOf(entry)).toEqual([]);
  });
});

describe("lineText: the words of a log line", () => {
  it("is a plain line itself, and an entry's text", () => {
    expect(lineText("SAE drew a card.")).toBe("SAE drew a card.");
    expect(lineText(logEntry(EVERY.cardDrawn, NAMES))).toBe("LIO drew Card C7.");
  });
});
