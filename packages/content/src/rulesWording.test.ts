// #418: the reworded card rules text (docs/proposals/card-rewording/, approved by the owner on 28 Oct). Every card's
// text says that points go to an action (or, at turn end, to placing influence: #426), states each Escalation move,
// and uses the clearer Ops-swing wording.
import { describe, expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";

const rules = (card: (typeof FIRST_DECK_CARDS)[number]): string => card.text.rules;
const effectJson = (card: (typeof FIRST_DECK_CARDS)[number]): string => JSON.stringify(card.effect);

/** How many spendPoints steps sit inside a turnEnd trigger anywhere in `value` (a card's effect). */
function turnEndSpends(value: unknown, atTurnEnd = false): number {
  if (Array.isArray(value)) return value.reduce((n: number, v) => n + turnEndSpends(v, atTurnEnd), 0);
  if (value === null || typeof value !== "object") return 0;
  const step = value as { op?: unknown; hook?: unknown };
  const inside = atTurnEnd || (step.op === "trigger" && step.hook === "turnEnd");
  const own = step.op === "spendPoints" && atTurnEnd ? 1 : 0;
  return Object.values(value).reduce((n: number, v) => n + turnEndSpends(v, inside), own);
}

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

  it("says 'placing influence' for exactly the spends at the end of the turn (Turn-end-place, #426)", () => {
    let turnEndCards = 0;
    for (const card of FIRST_DECK_CARDS) {
      // "N point(s)", not "spends N point(s)": e2-lio-007 reads "spends 2 points placing influence, or 1 point ...".
      const placing = [...rules(card).matchAll(/\d+ points? placing influence/g)].length;
      expect(placing, card.id).toBe(turnEndSpends(card.effect));
      if (placing > 0) turnEndCards++;
    }
    expect(turnEndCards).toBeGreaterThan(0);
  });

  it("a card with a spendPoints step says so, and a card without one does not", () => {
    for (const card of FIRST_DECK_CARDS) {
      expect(/spends \d+ points?/.test(rules(card)), card.id).toBe(effectJson(card).includes('"op":"spendPoints"'));
    }
  });

  it("states each Escalation move: raise for +1, lower for -1, and nothing for a card that does not move it", () => {
    for (const card of FIRST_DECK_CARDS) {
      const by = /"op":"escalate","by":(-?\d+)/.exec(effectJson(card))?.[1];
      const text = rules(card).toLowerCase();
      if (by === undefined) expect(text.includes("escalation"), card.id).toBe(false);
      else
        expect(
          text.includes(`${Number(by) > 0 ? "raise" : "lower"} escalation by ${Math.abs(Number(by))}`),
          card.id,
        ).toBe(true);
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
      for (const label of Object.values(card.text.answers ?? {})) {
        expect(label, card.id).not.toMatch(/cost \d+ (fewer|more)|spends \d+ (fewer|more)\b/);
        if (/each of its spends is worth \d+ (less|more)/i.test(label)) swings += 1;
      }
    }
    expect(swings).toBe(6);
  });
});
