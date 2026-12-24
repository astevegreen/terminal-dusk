// #917: every card's short player text (text.playerText) says what its effect does and nothing it does not: the same
// sides, amounts, branches and Escalation moves, in deck-plan.md's "Player-text guidelines". The rules text stays the
// authority. It covers every card in packages/content/cards: Era 1, 2, 3 and the future cards.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Card } from "./era1.ts";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";

const DONE: readonly Card[] = FIRST_DECK_CARDS;

/** How many card files packages/content/cards holds, in all its era folders. */
const cardFiles = (): number => {
  const root = new URL("../cards/", import.meta.url);
  return readdirSync(root).reduce(
    (n, era) => n + readdirSync(new URL(`${era}/`, root)).filter((file) => file.endsWith(".json")).length,
    0,
  );
};

const SIDE = { lio: "LIO", sae: "SAE" } as const;
const RIVAL = { lio: "SAE", sae: "LIO" } as const;

/** Every object inside `value` (a card's effect as plain JSON), at any depth, triggers and branches included. */
const objectsIn = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(objectsIn);
  if (value === null || typeof value !== "object") return [];
  const object = value as Record<string, unknown>;
  return [object, ...Object.values(object).flatMap(objectsIn)];
};

/** Every list of steps inside `value` (a card's effect), at any depth: the effect, each branch and each trigger's do. */
const stepListsIn = (value: unknown): Record<string, unknown>[][] => {
  if (value === null || typeof value !== "object") return [];
  const inner = Object.values(value).flatMap(stepListsIn);
  return Array.isArray(value) ? [value as Record<string, unknown>[], ...inner] : inner;
};

const stepsOf = (card: Card, op: string) => objectsIn(card.effect).filter((step) => step.op === op);
const text = (card: Card): string => card.text.playerText ?? "";
const capitalised = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);
const sorted = (values: Iterable<number>) => [...new Set(values)].sort((a, b) => a - b);

/** How many times each value occurs, as sorted "value x count" pairs: a multiset, so a second spend of one size counts. */
const counted = (values: readonly number[]): string[] => {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0] - b[0]).map(([value, count]) => `${value} x${count}`);
};

/**
 * The cards in the plainer words the owner approved on 24 Dec 2026: "LIO gets 1 point to use" for a spend, "gets 1 extra
 * point / 1 point fewer each time it spends points this turn" for an Ops swing. The other cards keep "LIO spends 1
 * point" and "each spend by LIO is worth 1 more" until their new words are approved. Both are checked below.
 */
const PLAIN_WORDS: readonly string[] = [
  "e1-lio-001",
  "e1-lio-002",
  "e1-lio-004",
  "e1-lio-006",
  "e1-lio-012",
  "e1-sae-008",
];

/** An Ops swing in the plainer words: the side, the amount and which way. */
const PLAIN_SWING = /\b(LIO|SAE) gets (\d+) (extra point|point fewer) each time it spends points this turn/g;

describe("the cards' player text (#917)", () => {
  it("every card of the eras done so far has one", () => {
    expect(DONE).toHaveLength(cardFiles());
    for (const card of DONE) expect(card.text.playerText, card.id).toBeTruthy();
  });

  // The text says one spend once, so the spends of an effect are counted, not just their sizes (a second spend of the
  // same size is one more mention). A phrase that covers several spends at once counts for each: "each side spends 2
  // points", "LIO, then SAE, spends 1 point". Where a card's two sides or its draw variants run the same spend down
  // different branches, the text says it once for all of them; those repeats are listed here per card, so that a card
  // whose text or effect changes is looked at again.
  const SAID_ONCE_FOR_MORE: Readonly<Record<string, readonly number[]>> = {
    "e1-neu-002": [1, 2], // both sides choose the same way: the same two spends, one per side
    "e1-neu-004": [1], // "Only one ratifies: the side that refused spends 1 point" and "Neither ratifies: each side ..." (2)
    "e1-neu-008": [1], // the same committed spend for either side
    "e2-neu-003": [1, 1], // "that side spends 1 point" and "its rival spends 1 point", for each of the two sides
    "e3-lio-001": [1, 2], // the same two spends for the two draw thresholds (3 or more, 2 or more)
    "e3-sae-003": [3, 4], // the same spend for each play-by branch
    "e3-neu-001": [1, 1, 1], // a backer's spend and the other side's end-of-turn spend, for each side and each outcome
    "e3-neu-002": [1, 1, 1, 1, 2], // each side's closing, opening and rival spends
    "e3-neu-009": [1, 1], // "that side spends 1 point" and "its rival spends 1 point", for each of the two sides
  };

  it("names exactly the amounts of points its effect can spend, spend by spend, as 'N point(s)'", () => {
    for (const card of DONE) {
      const spent = stepsOf(card, "spendPoints").map((step) => Number(step.amount));
      // A plainer swing ("gets 1 point fewer each time ...") is not a spend: the swing check below counts it.
      const t = text(card).replace(PLAIN_SWING, "");
      // "(2 when LIO plays this)" and "(2 if X is lasting)" state an amount too: the other branch of the spend before.
      // "and 1 more" is a second spend. "each side spends 2 points" and "LIO, then SAE, spends 1 point" are two spends.
      const said = [
        ...t.matchAll(/\b(\d+) (?:more )?point/g),
        ...t.matchAll(/\((\d+) when (?:LIO|SAE) plays this\)/g),
        ...t.matchAll(/\((\d+) if [^)]* is lasting\)/g),
        ...t.matchAll(/\band (\d+) more (?!spend)/g),
        ...t.matchAll(/each side spends (\d+) point/g),
        ...t.matchAll(/(?:LIO|SAE), then (?:LIO|SAE), spends (\d+) point/g),
      ].map((match) => Number(match[1]));
      const allSaid = [...said, ...(SAID_ONCE_FOR_MORE[card.id] ?? [])];
      expect(counted(allSaid), card.id).toEqual(counted(spent));
    }
  });

  it("lists a repeat only for a card that has one: every SAID_ONCE_FOR_MORE card is a card of the game", () => {
    const ids = new Set(DONE.map((card) => card.id));
    for (const id of Object.keys(SAID_ONCE_FOR_MORE)) expect(ids.has(id), id).toBe(true);
  });

  it("says 'placing influence' exactly when a spend waits for the end of the turn", () => {
    for (const card of DONE) {
      const atTurnEnd = stepsOf(card, "trigger").some((step) => step.hook === "turnEnd");
      expect(text(card).includes("placing influence"), card.id).toBe(atTurnEnd);
    }
  });

  it("states each Escalation move as 'Escalation rises/drops by N', and none for a card that does not move it", () => {
    for (const card of DONE) {
      const moves = stepsOf(card, "escalate").map((step) => Number(step.by));
      const said = [...text(card).matchAll(/Escalation (rises|drops) by (\d+)/g)].map(
        (match) => (match[1] === "rises" ? 1 : -1) * Number(match[2]),
      );
      expect(said, card.id).toEqual(moves);
      expect((text(card).match(/escalation/gi) ?? []).length, card.id).toBe(moves.length);
    }
  });

  it("an Ops swing reads 'worth N more/less' or 'gets N extra/fewer each time', '(never below N)' with a floor", () => {
    for (const card of DONE) {
      const swings = stepsOf(card, "modifier").map((step) => step.mod as { side: string; add: number; min?: number });
      const plain = [...text(card).matchAll(PLAIN_SWING)].map((match) => ({
        side: match[1]!.toLowerCase(),
        add: (match[3] === "extra point" ? 1 : -1) * Number(match[2]),
      }));
      const said = [...text(card).matchAll(/worth (\d+) (more|less)/g)].map(
        (match) => (match[2] === "more" ? 1 : -1) * Number(match[1]),
      );
      expect(sorted([...said, ...plain.map((swing) => swing.add)]), card.id).toEqual(
        sorted(swings.map((swing) => swing.add)),
      );
      // The plainer words name whose spends change, so the side is checked too.
      if (PLAIN_WORDS.includes(card.id)) expect(plain, card.id).toEqual(swings.map(({ side, add }) => ({ side, add })));
      expect(text(card).includes("(never below 1)"), card.id).toBe(swings.some((swing) => swing.min === 1));
      expect(text(card), card.id).not.toMatch(/never below (?!1\))/);
    }
  });

  it("a card is in the plainer words throughout, or not at all", () => {
    for (const card of DONE) {
      const plain = PLAIN_WORDS.includes(card.id);
      expect(/\bgets \d/.test(text(card)), card.id).toBe(plain);
      if (plain) expect(text(card), card.id).not.toMatch(/\bspends \d|\beach spend by\b|\bworth \d/);
      // Outside a swing, "gets N" is a spend, and "extra point" and "point fewer" have no other use.
      const spends = text(card).replace(PLAIN_SWING, "");
      expect(spends, card.id).not.toMatch(/extra point|points? fewer|\bgets \d+ (?!(?:more )?points? to use\b)/);
    }
  });

  it("names each lasting tag it records as 'Lasting: <Name>' and each one it checks by name", () => {
    for (const card of DONE) {
      for (const step of stepsOf(card, "marker")) {
        expect(step.lasting, `${card.id}: only lasting tags are recorded`).toBe(true);
        expect(text(card), card.id).toContain(`Lasting: ${capitalised(String(step.label))}`);
      }
      // "If Union founded is lasting", "if Hollow assurance or Precedent set is lasting", "Unless Proxy war is lasting".
      for (const cond of objectsIn(card.effect).filter((step) => step.op === "has")) {
        const tag = capitalised(String(cond.marker));
        const checks = [`f ${tag} is lasting`, `f ${tag} or `, ` or ${tag} is lasting`, `nless ${tag} is lasting`];
        expect(
          checks.some((check) => text(card).includes(check)),
          card.id,
        ).toBe(true);
      }
    }
  });

  it("names the deck of every draw, and the World deck when the rival plays a card that draws from its owner's deck", () => {
    for (const card of DONE) {
      const draws = stepsOf(card, "drawContingency").map((step) => step.side as "lio" | "sae" | "player");
      for (const side of draws) {
        const deck = side === "player" ? "the playing side's deck" : `${SIDE[side]}'s deck`;
        expect(text(card), card.id).toMatch(new RegExp(`[Dd]raws? from ${deck}`));
      }
      const owner = card.affiliation === "neutral" ? undefined : card.affiliation;
      const world = owner !== undefined && draws.includes(owner);
      expect(text(card).includes("World deck"), card.id).toBe(world);
      if (world) expect(text(card), card.id).toContain(`(the World deck when ${RIVAL[owner]} plays this)`);
      if (draws.length === 0) expect(text(card), card.id).not.toMatch(/deck/);
    }
  });

  it("says who chooses: 'X chooses whether', or 'Both sides secretly choose whether'", () => {
    for (const card of DONE) {
      const who = stepsOf(card, "choose").map((step) => step.who as "lio" | "sae" | "both");
      const says = who.map((w) => (w === "both" ? "Both sides secretly choose whether" : `${SIDE[w]} chooses whether`));
      expect(
        [...text(card).matchAll(/(Both sides secretly|LIO|SAE) chooses? whether/g)].map((m) => m[0]),
        card.id,
      ).toEqual(says);
    }
  });

  it("says 'when X plays this' for a card that depends on who played it, never 'If X played this card'", () => {
    for (const card of DONE) {
      // A playedBy branch, not a trigger's filter ("after each later card LIO plays this turn").
      const played = stepsOf(card, "if")
        .map((step) => step.cond as Record<string, unknown>)
        .filter((cond) => cond.op === "playedBy");
      // Either side may be named: "(2 when LIO plays this)" or, for the other branch, "when SAE plays this".
      if (played.length > 0) expect(text(card), card.id).toMatch(/[Ww]hen (LIO|SAE) plays this/);
      expect(text(card), card.id).not.toMatch(/played this card/);
    }
  });

  it("states exactly the draw thresholds its effect checks: 'N or more' for atLeast, 'N or less' for atMost", () => {
    for (const card of DONE) {
      const conds = objectsIn(card.effect).filter((step) => step.op === "atLeast" || step.op === "atMost");
      const checked = conds.map((cond) => `${String(cond.value)} or ${cond.op === "atLeast" ? "more" : "less"}`);
      const said = [...text(card).matchAll(/\b\d+ or (?:more|less)/g)].map((match) => match[0]);
      expect([...new Set(said)].sort(), card.id).toEqual([...new Set(checked)].sort());
    }
  });

  // A step after a draw's or a one-side choice's branches happens whatever the result, so it must not read as part of
  // the last branch (the reviewer, #932 and era 2): "Whatever the draw, ..." / "Either way, ...".
  it("says 'Whatever the draw,' or 'Either way,' for a step that follows a draw's or a choice's branches", () => {
    const DOES = new Set([
      "spendPoints",
      "escalate",
      "modifier",
      "trigger",
      "marker",
      "discardFromHand",
      "revealHand",
      "choose",
    ]);
    for (const card of DONE) {
      for (const list of stepListsIn(card.effect)) {
        list.forEach((step, i) => {
          const next = list[i + 1];
          if (step.op !== "if" || next === undefined || !DOES.has(String(next.op))) return;
          const cond = step.cond as Record<string, unknown>;
          if (cond.op === "atLeast" || cond.op === "atMost")
            expect(text(card), card.id).toMatch(/[Ww]hatever the draw,/);
          if (cond.op === "yes" && cond.side === undefined) expect(text(card), card.id).toContain("Either way,");
          // agy on #934: after "When SAE plays this: ...", a step for either player says "Whoever plays this, ...".
          if (cond.op === "playedBy" && step.else === undefined) {
            expect(text(card), card.id).toContain("Whoever plays this,");
          }
        });
      }
    }
  });

  it("says who discards and how many, and 'at random' for a random discard", () => {
    for (const card of DONE) {
      const discards = stepsOf(card, "discardFromHand").map((step) => {
        const count = Number(step.count);
        const random = step.chosenBy === undefined ? " at random" : "";
        return `${SIDE[step.side as "lio" | "sae"]} discards ${count} card${count === 1 ? "" : "s"}${random}`;
      });
      const said = [...text(card).matchAll(/(?:LIO|SAE) discards \d+ cards?(?: at random)?/g)].map((m) => m[0]);
      expect(said, card.id).toEqual(discards);
    }
  });

  // A card that asks both sides names its spender by role ("that side", "its rival", "each side", "the side that
  // refused"), never as LIO or SAE: its effect must spend for both sides, and its text must not name one side a spender.
  it("names the spenders of a card that asks both sides by role, and its effect makes both sides spend", () => {
    const ROLE = /that side|its rival|each side|the other|the side that|\ba backer\b|\bit spends|\bits spends/;
    for (const card of DONE.filter((c) => stepsOf(c, "choose").some((step) => step.who === "both"))) {
      const spenders = new Set(stepsOf(card, "spendPoints").map((step) => step.side));
      expect([...spenders].sort(), card.id).toEqual(["lio", "sae"]);
      expect(text(card), card.id).toMatch(ROLE);
      expect(text(card), card.id).not.toMatch(/\b(?:LIO|SAE)(?: spends|, then (?:LIO|SAE), spends| \d+ points?\b)/);
    }
  });

  it("names as spenders exactly the sides its effect makes spend", () => {
    for (const card of DONE.filter((c) => !stepsOf(c, "choose").some((step) => step.who === "both"))) {
      const spenders = new Set(stepsOf(card, "spendPoints").map((step) => SIDE[step.side as "lio" | "sae"]));
      // "LIO spends", "SAE 2 points" ("LIO spends 1 point and SAE 2 points"), "LIO, then SAE, spends", "each side spends".
      const named = new Set(
        [...text(card).matchAll(/\b(LIO|SAE)(?: spends|, then (?:LIO|SAE), spends| \d+ points?\b)/g)].map((m) => m[1]),
      );
      for (const m of text(card).matchAll(/, then (LIO|SAE), spends/g)) named.add(m[1]!);
      for (const m of text(card).matchAll(/\b(LIO|SAE) gets \d+ (?:more )?points? to use/g)) named.add(m[1]!);
      if (/each side spends/.test(text(card))) ["LIO", "SAE"].forEach((side) => named.add(side));
      expect([...named].sort(), card.id).toEqual([...spenders].sort());
    }
  });

  it("says who sees a shown hand, and that a once-only card leaves the game", () => {
    for (const card of DONE) {
      const shown = stepsOf(card, "revealHand").map((step) => step.side as "lio" | "sae");
      const said = [...text(card).matchAll(/sees (LIO|SAE)'s hand/g)].map((match) => match[1]);
      expect(said, card.id).toEqual(shown.map((side) => SIDE[side]));
      expect(text(card).includes("leaves the game after its event"), card.id).toBe(
        card.flags?.removeAfterEvent === true,
      );
    }
  });
});
