// The ruleset id (rulesetId.ts): it moves with everything that decides how a game goes, and never with words alone, so
// a card change cannot be released under the id of the games already saved or being played.
import { FIRST_DECK_CARDS, cardDef } from "@terminal-dusk/content/first-deck";
import { ENGINE_VERSION } from "@terminal-dusk/engine";
import type { CardDef, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { FIRST_DECK_SETUPS, firstDeckRuleset } from "./firstDeck.ts";
import { canonicalJson, rulesetIdOf } from "./rulesetId.ts";

const { cards } = firstDeckRuleset;
/** The eras' events are part of the rules beside the cards, so every id built here holds them. */
const eraEvents = firstDeckRuleset.eraEvents!;
const idOf = (defs: readonly CardDef[], setups: readonly unknown[] = FIRST_DECK_SETUPS) =>
  rulesetIdOf({ id: "first-deck", cards: defs, eraEvents }, setups);
/** The first deck's id with its first card changed. */
const idWithFirst = (change: Partial<CardDef>) => idOf([{ ...cards[0]!, ...change }, ...cards.slice(1)]);
/** The first deck's id with its first setup (the base game) changed. */
const idWithBase = (change: object) =>
  idOf(cards, [{ ...FIRST_DECK_SETUPS[0], ...change }, ...FIRST_DECK_SETUPS.slice(1)]);

describe("the first deck's ruleset id", () => {
  it("names the deck, the engine version and the content", () => {
    expect(firstDeckRuleset.id).toBe(idOf(cards));
    expect(firstDeckRuleset.id).toMatch(new RegExp(`^first-deck-${ENGINE_VERSION}-[0-9a-f]{12}$`));
  });

  it("stays the same when only words change: names, rules text, history and art", () => {
    const reworded = FIRST_DECK_CARDS.map((card) =>
      cardDef({ ...card, text: { ...card.text, name: "New", rules: "New.", history: "New.", art: "art/new" } }),
    );
    expect(idOf(reworded)).toBe(firstDeckRuleset.id);
  });

  it("stays the same when the names on the map or of the tech steps change", () => {
    let renamed = 0;
    const setups = JSON.parse(JSON.stringify(FIRST_DECK_SETUPS), (key, value: unknown) => {
      if (key !== "name") return value;
      renamed++;
      return "New";
    }) as unknown[];
    expect(renamed).toBeGreaterThan(0);
    expect(idOf(cards, setups)).toBe(firstDeckRuleset.id);
  });

  it("changes with any card's effect", () => {
    const ids = cards.map((card, at) =>
      idOf(cards.with(at, { ...card, effect: [...card.effect, { op: "escalate", by: 1 }] })),
    );
    expect(new Set([firstDeckRuleset.id, ...ids]).size).toBe(cards.length + 1);
  });

  it("changes with a card's points, side, era or once-only flag", () => {
    const first = cards[0]!;
    const ids = [
      idWithFirst({ ops: first.ops + 1 }),
      idWithFirst({ affiliation: first.affiliation === "lio" ? "sae" : "lio" }),
      idWithFirst({ era: "era-9" }),
      idOf(cards.map((card, at) => (at > 0 ? card : withFlag(card)))),
    ];
    expect(new Set([firstDeckRuleset.id, ...ids]).size).toBe(5);
  });

  it("changes when a card joins, leaves or moves in the deck", () => {
    const ids = [idOf(cards.slice(1)), idOf([...cards, { ...cards[0]!, id: "new" }]), idOf([...cards].reverse())];
    expect(new Set([firstDeckRuleset.id, ...ids]).size).toBe(4);
  });

  it("changes with the ruleset's step limit", () => {
    const limits = { stepBudget: 5 };
    const limited = rulesetIdOf({ id: "first-deck", cards, eraEvents, limits }, FIRST_DECK_SETUPS);
    expect(limited).not.toBe(firstDeckRuleset.id);
  });

  it("changes with an event an era starts with, what it does, and the game that names it", () => {
    const withEvent = (effect: Step[], setups: readonly unknown[] = FIRST_DECK_SETUPS) =>
      rulesetIdOf({ id: "first-deck", cards, eraEvents: [{ id: "event", era: "era-2", effect }] }, setups);
    const base = FIRST_DECK_SETUPS[0] as { eras: object[] };
    const naming = [{ ...base, eras: [{ ...base.eras[0], eraEvent: "event" }, ...base.eras.slice(1)] }];
    const ran: Step[] = [{ op: "marker", label: "ran" }];
    const ids = [
      withEvent(ran),
      withEvent([...ran, { op: "escalate", by: -1 }]),
      withEvent(ran, [...naming, ...FIRST_DECK_SETUPS.slice(1)]),
    ];
    expect(new Set([firstDeckRuleset.id, ...ids]).size).toBe(4);
  });

  it("changes with a game's length, plays, hand size or map", () => {
    const map = FIRST_DECK_SETUPS.at(-1) as { countries: { stability: number }[] };
    const harder = { ...map, countries: map.countries.map((c) => ({ ...c, stability: c.stability + 1 })) };
    const ids = [
      idWithBase({ turns: 9 }),
      idWithBase({ playsPerTurn: 3 }),
      idWithBase({ handSize: 6 }),
      idOf(cards, FIRST_DECK_SETUPS.with(-1, harder as never)),
    ];
    expect(new Set([firstDeckRuleset.id, ...ids]).size).toBe(5);
  });
});

/** `card` with its once-only flag turned the other way. */
function withFlag(card: CardDef): CardDef {
  const { flags, ...rest } = card;
  return flags === undefined ? { ...rest, flags: { removeAfterEvent: true } } : rest;
}

describe("canonical JSON", () => {
  it("does not depend on the order of an object's keys, and does on a list's", () => {
    expect(canonicalJson({ b: [1, { d: 1, c: null }], a: undefined })).toBe('{"b":[1,{"c":null,"d":1}]}');
    expect(canonicalJson({ a: 1, b: 2 })).toBe(canonicalJson({ b: 2, a: 1 }));
    expect(canonicalJson([1, 2])).not.toBe(canonicalJson([2, 1]));
  });
});
