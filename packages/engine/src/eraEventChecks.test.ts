// The checks on the eras' events (#1106): createGame takes only well-formed ones that need no player, and a setup may
// name only an event of its own era, once. An event is no card, so it can't be in a hand or a deck.
import { describe, expect, it } from "vitest";
import { createGame } from "./index.ts";
import type { EraEntry, Ruleset, Setup, Step } from "./index.ts";
import { choose, forEach, ifYes, makeSetup, marker, ruleset, sideCard, withCards } from "./test/game.ts";
import { spend } from "./test/mapGame.ts";

const x1 = { id: "x1", era: "era-2", effect: [marker("ran")] };
const withEvents = (eraEvents: unknown, base: Ruleset = ruleset): Ruleset => ({ ...base, eraEvents }) as Ruleset;
const check = (rs: Ruleset, setup: Setup = makeSetup()): string => {
  const r = createGame(rs, setup, "seed-1");
  return r.ok ? "ok" : `${r.error.code}: ${r.error.message}`;
};
const effect = (steps: unknown[]): string => check(withEvents([{ ...x1, effect: steps }]));
const turnEnd = { kind: "turnEnd" } as const;

describe("the ruleset's era events", () => {
  it("may be left out, or be a list of well-formed events", () => {
    expect(check(ruleset)).toBe("ok");
    expect(check(withEvents([x1, { ...x1, id: "x2" }]))).toBe("ok");
  });

  it.each([
    ["not a list", {}],
    ["an empty list", []],
    ["no event", [null]],
    ["no id", [{ ...x1, id: "" }]],
    ["an id that is not text", [{ ...x1, id: 3 }]],
    ["no era", [{ ...x1, era: "" }]],
    ["no effect", [{ ...x1, effect: [] }]],
    ["an effect that is not a list", [{ ...x1, effect: "ran" }]],
    ["the same id twice", [x1, x1]],
    ["a card's id", [{ ...x1, id: "l1" }]],
  ])("is refused with %s", (_what, events) => {
    expect(check(withEvents(events))).toMatch(/^invalidRuleset: /);
  });

  it("may use every step that needs no player", () => {
    const steps: Step[] = [
      choose("a"),
      choose("b", "both"),
      ifYes("a", [marker("yes")], [spend("sae", 3, { placeOnly: true })]),
      forEach(["lio", "sae"], "x", [{ op: "escalate", by: -1 }]),
      { op: "addInfluence", side: "lio", country: "alpha", amount: 1 },
      { op: "removeInfluence", side: "sae", country: "alpha", amount: 1 },
      { op: "moveScore", towards: "sae", by: 1 },
      { op: "modifier", mod: { hook: "opsValue", side: "both", add: 1 }, duration: turnEnd },
      { op: "revealHand", side: "lio" },
    ];
    expect(effect(steps)).toBe("ok");
  });

  const refused: [string, unknown, RegExp][] = [
    ["a test of who played it", { op: "if", cond: { op: "playedBy", side: "lio" }, then: [] }, /played it/],
    ["a draw from the player's deck", { op: "drawContingency", side: "player", bind: "d" }, /drawContingency/],
    ["a draw from a side's deck", { op: "drawContingency", side: "lio", bind: "d" }, /drawContingency/],
    ["a raise of Escalation", { op: "escalate", by: 1 }, /raises Escalation/],
    ["a discard", { op: "discardFromHand", side: "lio", count: 1 }, /discardFromHand/],
    ["a reaction", { op: "trigger", hook: "turnEnd", do: [marker("x")], duration: turnEnd }, /trigger/],
    ["a card choice", { op: "choose", who: "both", decision: { kind: "chooseCard" }, bind: "c" }, /pick a card/],
    ["points marked as a play's", { ...spend("lio", 1), play: true }, /only the engine/],
    ["points marked as a card's", { ...spend("lio", 1), cardPoints: true }, /only the engine/],
    ["a malformed step", { op: "escalate", by: 0 }, /non-zero/],
    ["a step the engine doesn't know", { op: "explode" }, /explode/],
  ];
  it.each(refused)("may not hold %s, at any depth", (_what, step, why) => {
    for (const steps of [
      [step],
      [ifYes("a", [step as Step])],
      [ifYes("a", [], [step as Step])],
      [forEach(["a"], "x", [step as Step])],
    ]) {
      expect(effect(steps)).toMatch(/^invalidRuleset: Era event x1's effect /);
      expect(effect(steps)).toMatch(why);
    }
  });

  it("may set a lasting marker a card tests, and test one a card sets, but not one nobody sets", () => {
    const has = (label: string): Step => ({ op: "if", cond: { op: "has", marker: label }, then: [marker("yes")] });
    const sets: Step = { op: "marker", label: "tag", lasting: true };
    const reads = withCards(sideCard("l1", 1, [has("tag")]));
    expect(check(reads)).toMatch(/Card l1's effect tests has "tag"/);
    expect(check(withEvents([{ ...x1, effect: [sets] }], reads))).toBe("ok");
    expect(check(withEvents([{ ...x1, effect: [has("tag")] }], withCards(sideCard("l1", 1, [sets]))))).toBe("ok");
    expect(effect([has("tag")])).toMatch(/Era event x1's effect tests has "tag"/);
  });
});

describe("the era events a setup names", () => {
  const cards = ruleset.cards.map((c) => (c.id.startsWith("z") ? { ...c, era: "era-2" } : c));
  const rs = withEvents([x1, { ...x1, id: "x3", era: "era-3" }], { ...ruleset, cards });
  const entry: EraEntry = { era: "era-2", turn: 2, cards: ["z1"], eraEvent: "x1" };
  const checkEras = (...eras: EraEntry[]): string => check(rs, { ...makeSetup(3), deck: ["z3"], eras });

  it("an era may name its own event, or none", () => {
    expect(checkEras(entry)).toBe("ok");
    expect(checkEras({ era: "era-2", turn: 2, cards: ["z1"] })).toBe("ok");
  });

  it.each<[string, EraEntry[], RegExp]>([
    ["an event the ruleset lacks", [{ ...entry, eraEvent: "x9" }], /not in the ruleset/],
    ["a card", [{ ...entry, eraEvent: "l9" }], /not in the ruleset/],
    ["another era's event", [{ ...entry, eraEvent: "x3" }], /belongs to era era-3/],
    ["one event twice", [entry, { ...entry, turn: 3, cards: ["z2"] }], /twice/],
    ["an event on cards that join the era in play", [{ ...entry, extendsEra: true }], /adds to the era in play/],
  ])("may not name %s", (_what, eras, why) => {
    expect(checkEras(...eras)).toMatch(/^invalidSetup: /);
    expect(checkEras(...eras)).toMatch(why);
  });

  it("an event can't be dealt or put in a deck: it is no card", () => {
    const base = makeSetup();
    expect(check(rs, { ...base, deck: [...base.deck, "x1"] })).toMatch(/the draw pile holds x1/);
    expect(check(rs, { ...base, hands: { ...base.hands, lio: [...base.hands.lio, "x1"] } })).toMatch(/hand holds x1/);
  });
});
