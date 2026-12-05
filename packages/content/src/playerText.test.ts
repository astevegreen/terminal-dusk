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

describe("the cards' player text (#917)", () => {
  it("every card of the eras done so far has one", () => {
    expect(DONE).toHaveLength(cardFiles());
    for (const card of DONE) expect(card.text.playerText, card.id).toBeTruthy();
  });

  it("names exactly the amounts of points its effect can spend, as 'N point(s)'", () => {
    for (const card of DONE) {
      const spent = stepsOf(card, "spendPoints").map((step) => Number(step.amount));
      // "(2 when LIO plays this)" states an amount too: the other branch of a card that depends on who played it.
      const said = [
        ...text(card).matchAll(/\b(\d+) point/g),
        ...text(card).matchAll(/\((\d+) when (?:LIO|SAE) plays this\)/g),
      ].map((match) => Number(match[1]));
      expect(sorted(said), card.id).toEqual(sorted(spent));
    }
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

  it("an Ops swing reads 'worth N more/less', with '(never below N)' exactly when the swing has a floor", () => {
    for (const card of DONE) {
      const swings = stepsOf(card, "modifier").map((step) => step.mod as { add: number; min?: number });
      const said = [...text(card).matchAll(/worth (\d+) (more|less)/g)].map(
        (match) => (match[2] === "more" ? 1 : -1) * Number(match[1]),
      );
      expect(sorted(said), card.id).toEqual(sorted(swings.map((swing) => swing.add)));
      expect(text(card).includes("(never below 1)"), card.id).toBe(swings.some((swing) => swing.min === 1));
      expect(text(card), card.id).not.toMatch(/never below (?!1\))/);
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

  // A card that asks both sides names the spender as "that side", "its rival" or "each side", so it is left out.
  it("names as spenders exactly the sides its effect makes spend", () => {
    for (const card of DONE.filter((c) => !stepsOf(c, "choose").some((step) => step.who === "both"))) {
      const spenders = new Set(stepsOf(card, "spendPoints").map((step) => SIDE[step.side as "lio" | "sae"]));
      // "LIO spends", "SAE 2 points" ("LIO spends 1 point and SAE 2 points"), "LIO, then SAE, spends", "each side spends".
      const named = new Set(
        [...text(card).matchAll(/\b(LIO|SAE)(?: spends|, then (?:LIO|SAE), spends| \d+ points?\b)/g)].map((m) => m[1]),
      );
      for (const m of text(card).matchAll(/, then (LIO|SAE), spends/g)) named.add(m[1]!);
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
