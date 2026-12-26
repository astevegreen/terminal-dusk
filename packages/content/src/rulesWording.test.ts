// #418: the reworded card rules text (docs/proposals/card-rewording/, approved by the owner on 28 Oct). Every card's
// text says that points go to an action (or, at turn end, to placing influence: #426), states each Escalation move,
// and uses the clearer Ops-swing wording. The words of a spend's limits (#1106) are limitedWording.test.ts's.
import { describe, expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { spendsIn } from "./test/spendWords.ts";

const rules = (card: (typeof FIRST_DECK_CARDS)[number]): string => card.text.rules;
const effectJson = (card: (typeof FIRST_DECK_CARDS)[number]): string => JSON.stringify(card.effect);

describe("the cards' rules text after the rewording", () => {
  it("says where every spent point goes: 'on actions' for 1, 'on one action' for 2 or more, or 'placing influence'", () => {
    for (const card of FIRST_DECK_CARDS) {
      const spends = [...rules(card).matchAll(/spends (\d+) points?(.{0,18})/g)];
      for (const [whole, amount, after] of spends) {
        const expected = Number(amount) >= 2 ? " on one action" : " on actions";
        const said = after?.startsWith(expected) === true || after?.startsWith(" placing influence") === true;
        expect(said, `${card.id}: "${whole}"`).toBe(true);
      }
    }
  });

  it("says 'placing influence' for exactly the spends that only place: at the end of the turn (#426) or placeOnly", () => {
    let turnEndCards = 0;
    for (const card of FIRST_DECK_CARDS) {
      // "N point(s)", not "spends N point(s)": a second amount said without its own "spends" is counted too.
      const placing = [...rules(card).matchAll(/\d+ points? placing influence/g)].length;
      expect(placing, card.id).toBe(spendsIn(card.effect).filter((spend) => spend.places).length);
      if (placing > 0) turnEndCards++;
    }
    expect(turnEndCards).toBeGreaterThan(0);
  });

  it("says each bonus to a number drawn, 'add N to the result', for exactly the steps that add to it", () => {
    let bonusCards = 0;
    for (const card of FIRST_DECK_CARDS) {
      const bonuses = [...effectJson(card).matchAll(/"op":"addToNumber","var":"\w+","amount":(-?\d+)/g)];
      const said = [...rules(card).matchAll(/\badd (\d+) to the result\b/gi)];
      expect(
        said.map(([, n]) => n),
        card.id,
      ).toEqual(bonuses.map(([, n]) => n));
      if (bonuses.length > 0) bonusCards++;
    }
    expect(bonusCards).toBeGreaterThan(0);
  });

  it("a card with a spendPoints step says so, and a card without one does not", () => {
    for (const card of FIRST_DECK_CARDS) {
      expect(/spends \d+ points?/.test(rules(card)), card.id).toBe(effectJson(card).includes('"op":"spendPoints"'));
    }
  });

  it("states each Escalation move: raise for +1, lower for -1, and nothing for a card that does not move it", () => {
    for (const card of FIRST_DECK_CARDS) {
      const moves = [...effectJson(card).matchAll(/"op":"escalate","by":(-?\d+)/g)].map(
        ([, by]) => `${Number(by) > 0 ? "raise" : "lower"} escalation by ${Math.abs(Number(by))}`,
      );
      const text = rules(card).toLowerCase();
      expect(text.match(/(?:raise|lower) escalation by \d+/g) ?? [], card.id).toEqual(moves);
      expect(text.match(/escalation/g) ?? [], card.id).toHaveLength(moves.length);
    }
  });

  // Owner's decision, 4 Dec 2026 (#921): "spends 1 fewer" read as "pays less", so a swing now says what a spend is worth.
  it("an Ops swing reads 'for the rest of this turn, each spend by X is worth N less/more', never 'spends N fewer'", () => {
    for (const card of FIRST_DECK_CARDS) {
      expect(rules(card), card.id).not.toMatch(/points spent by/);
      expect(rules(card), card.id).not.toMatch(/count \d+ (more|less)/);
      expect(rules(card), card.id).not.toMatch(/spends \d+ (fewer|more)\b/);
      expect(rules(card), card.id).not.toMatch(/cost \d+ (fewer|more)/);
      const swing = effectJson(card).includes('"hook":"opsValue"');
      const says = /for the rest of this turn, each spend by (LIO|SAE|either side) is worth \d+ (more|less)/i;
      expect(says.test(rules(card)), card.id).toBe(swing);
    }
  });

  it("an Ops swing's floor reads '(never below N)' right after its swing", () => {
    for (const card of FIRST_DECK_CARDS) {
      const floors = rules(card).match(/never below \d+/g) ?? [];
      const bracketed = rules(card).match(/is worth \d+ less \(never below \d+\)/g) ?? [];
      expect(bracketed.length, card.id).toBe(floors.length);
    }
  });

  it("the answer labels of Ops-swing answers say 'each of its spends is worth N less/more', never 'cost N fewer'", () => {
    let swings = 0;
    for (const card of FIRST_DECK_CARDS) {
      const { answers, sideAnswers } = card.text;
      for (const label of [answers, sideAnswers?.lio, sideAnswers?.sae].flatMap((pair) => Object.values(pair ?? {}))) {
        expect(label, card.id).not.toMatch(/cost \d+ (fewer|more)|spends \d+ (fewer|more)\b/);
        if (/each of (its|\{side\}'s|\{rival\}'s) spends is worth \d+ (less|more)/i.test(label)) swings += 1;
      }
    }
    expect(swings).toBe(4);
  });
});
