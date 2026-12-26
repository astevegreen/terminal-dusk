// #917: what a card's short player text says about points: each spend's amount, placing influence, the Ops swings and
// the plainer words. The other checks are in playerText.test.ts and playerTextSides.test.ts.
import { describe, expect, it } from "vitest";
import type { Card } from "./era1.ts";
import { POINTS_SAID, SWING_ONLY } from "./test/spendWords.ts";
import { DONE, objectsIn, stepsOf, SWING, text, withoutSwings } from "./test/playerTextCards.ts";

/** Texts whose one amount carries its other value in a bracket: "gets 3 points (4 if ... is lasting) for placing". */
const BRACKETED_AMOUNT: readonly string[] = ["e2-neu-002", "e2-lio-007"];

/** How many times each value occurs, as sorted "value x count" pairs: a multiset, so a second spend of one size counts. */
const counted = (values: readonly number[]): string[] => {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0] - b[0]).map(([value, count]) => `${value} x${count}`);
};

/** Each swing the text names, as "side add": the side is the last one named before it ("that side" or "it" is either). */
const swingsSaid = (card: Card): string[] =>
  [...text(card).matchAll(SWING)].flatMap((match) => {
    const before = text(card).slice(0, match.index);
    const subject = [...before.matchAll(/\b(?:LIO|SAE|[Ee]ach side|that side|it)\b/g)].at(-1)?.[0] ?? "";
    const add = Number(match[1] ?? match[3]) * ((match[2] ?? match[4])!.startsWith("extra") ? 1 : -1);
    const sides = subject === "LIO" || subject === "SAE" ? [subject.toLowerCase()] : ["lio", "sae"];
    return sides.map((side) => `${side} ${add}`);
  });

/** A bracket the points patterns would read as an amount of points: an amount of influence under a tag. */
const NOT_POINTS: Readonly<Record<string, string>> = {
  "e2-sae-007": "(5 if Korean Crisis is lasting)",
  "e3-sae-003": "(3 if Hollow assurance or Precedent set is lasting)",
  "e3-lio-018": "(4 if Programme revealed is lasting)",
  "ef-lio-003": "(2 if Precedent set is lasting)",
};

/** A move of the score by who played the card, "(1 when SAE plays this)": the bracket there is no amount of points. */
const SCORE_BY_PLAYER = /(score moves \d+ towards (?:LIO|SAE)) \(\d+ when (?:LIO|SAE) plays this\)/g;

/** Long cards that say "gets 1 point" without "to use", to stay within 280 characters (owner, 24 Dec 2026). SARS says
 * it of the side that did not hide the outbreak: "A side that didn't gets 1 point." October 7 and Gaza's approved words
 * say "2 points for placing in the Middle East and North Africa", without "influence", and Full-Scale Invasion's
 * "1 point for placing in Europe". */
const SHORT_FORM: readonly string[] = ["e2-neu-003", "e2-sae-001", "e3-neu-009", "e3-sae-004"];

describe("the points in the cards' player text (#917)", () => {
  // The text says one spend once, so the spends of an effect are counted, not just their sizes (a second spend of the
  // same size is one more mention). A phrase that covers several spends at once counts for each: "each side gets 2
  // points", "SAE, then LIO, gets 1 point". Where a card's two sides or its draw variants run the same spend down
  // different branches, the text says it once for all of them; those repeats are listed here per card, so that a card
  // whose text or effect changes is looked at again.
  const SAID_ONCE_FOR_MORE: Readonly<Record<string, readonly number[]>> = {
    "e2-neu-002": [3, 3, 3, 4, 4, 4], // one spend of 3, or 4, for each side, whichever of them is behind
    "e1-neu-002": [1], // "Refuse: that side gets 1 point to use", for either side
    "e1-neu-004": [1, 1], // "Refuse: that side gets 1 point", for either side, alone or both
    "e1-neu-008": [3, 3], // the same committed and refused spends for either side
    "e1-neu-010": [1], // "Hold back: that side gets 1 point to use", for either side
    "e2-neu-003": [1, 2], // "the rival of a side that hid it gets 2", "a side that didn't gets 1": once for each side
    "e3-neu-002": [2, 3], // the same shared and kept spends for either side
    "e3-neu-009": [1, 2], // "its rival gets 1 point" and "its rival gets 2 points", for either side
    "e2-sae-014": [3], // one spend of 3 for each of the two tags: "(3 if ... or ... is lasting)"
    "e2-neu-009": [1], // "a side that didn't gets 1 point", for either side
    "ef-neu-001": [1, 1, 2, 2, 3], // the same answers for whichever side plays it
    "ef-neu-003": [2], // "the playing side gets 2 points", for either side
  };

  it("names exactly the amounts of points its effect can spend, spend by spend, as 'N point(s)'", () => {
    for (const card of DONE) {
      const spent = stepsOf(card, "spendPoints").map((step) => Number(step.amount));
      // A swing ("gets 1 point fewer each time ...") is not a spend: the swing check below counts it.
      const bracket = NOT_POINTS[card.id];
      if (bracket !== undefined) expect(text(card), card.id).toContain(bracket);
      const t = withoutSwings(card)
        .replace(SCORE_BY_PLAYER, "$1")
        .replace(bracket ?? "", "");
      // "(2 when LIO plays this)" and "(2 if X is lasting)" state an amount too: the other branch of the spend before.
      // "each side gets 2 points" and "SAE, then LIO, gets 1 point" are two spends. The last three are one card's
      // "points for placing influence: 2 if X is lasting, or 1 if not (1 or none when SAE plays this)".
      const said = [
        ...t.matchAll(POINTS_SAID),
        ...t.matchAll(/\((\d+) when (?:LIO|SAE) plays this\)/g),
        ...t.matchAll(/\((\d+) if [^)]* is lasting\)/g),
        ...t.matchAll(/each side gets (\d+) point/g),
        ...t.matchAll(/(?:LIO|SAE), then (?:LIO|SAE), gets (\d+) point/g),
        ...t.matchAll(/: (\d+) if [^,]* is lasting, or/g),
        ...t.matchAll(/, or (\d+) if not/g),
        ...t.matchAll(/\((\d+) or none when (?:LIO|SAE) plays this\)/g),
      ].map((match) => Number(match[1]));
      const allSaid = [...said, ...(SAID_ONCE_FOR_MORE[card.id] ?? [])];
      expect(counted(allSaid), card.id).toEqual(counted(spent));
    }
  });

  it("lists a repeat only for a card that has one: every SAID_ONCE_FOR_MORE card is a card of the game", () => {
    const ids = new Set(DONE.map((card) => card.id));
    for (const id of Object.keys(SAID_ONCE_FOR_MORE)) expect(ids.has(id), id).toBe(true);
  });

  it("says 'placing influence' exactly when a spend only places: at the end of the turn, or by the card's own limit", () => {
    for (const card of DONE) {
      const atTurnEnd = stepsOf(card, "trigger").some((step) => step.hook === "turnEnd");
      const placeOnly = stepsOf(card, "spendPoints").some((step) => step.placeOnly === true);
      expect(text(card).includes("placing influence"), card.id).toBe(atTurnEnd || placeOnly);
    }
  });

  it("an Ops swing reads 'gets N extra/fewer each time', for the sides it changes, '(never below N)' with a floor", () => {
    for (const card of DONE) {
      const swings = stepsOf(card, "modifier").map((step) => step.mod as { side: string; add: number; min?: number });
      const changed = swings.flatMap(({ side, add }) =>
        (side === "lio" || side === "sae" ? [side] : ["lio", "sae"]).map((s) => `${s} ${add}`),
      );
      // Said once each, though the effect may hold one swing in several branches.
      expect(swingsSaid(card).sort(), card.id).toEqual([...new Set(changed)].sort());
      expect(text(card).includes("(never below 1)"), card.id).toBe(swings.some((swing) => swing.min === 1));
      expect(text(card), card.id).not.toMatch(/never below (?!1\))/);
    }
  });

  it("every card is in the plainer words: a side 'gets' points, 'to use' or 'for placing influence'", () => {
    for (const card of DONE) {
      expect(text(card), card.id).not.toMatch(/\bspends? \d|\bspend by\b|\bspends are\b|\bworth \d/);
      // Outside a swing, "extra" and "fewer" have no use, and points say what they are for.
      const spends = withoutSwings(card);
      expect(spends, card.id).not.toMatch(SWING_ONLY);
      const read = BRACKETED_AMOUNT.includes(card.id) ? spends.replace(/ \(\d+ if [^)]* is lasting\)/, "") : spends;
      const bare = /\bgets \d+ (?!(?:more )?points? (?:to use|for placing influence)\b)/.test(read);
      expect(bare, card.id).toBe(SHORT_FORM.includes(card.id));
      // One point is used as the player likes; two or more go on one action.
      for (const [, amount, one] of spends.matchAll(/\bgets (\d+) (?:more )?points? to use( on one action)?/g)) {
        expect(one !== undefined, `${card.id}: ${amount}`).toBe(Number(amount) > 1);
      }
    }
  });
});
