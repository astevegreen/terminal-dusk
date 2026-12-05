// #917: every card's short player text (text.playerText) says what its effect does and nothing it does not: the same
// sides, amounts, branches and Escalation moves, in deck-plan.md's "Player-text guidelines". The rules text stays the
// authority. The eras done so far are listed here; the list grows by one era per pull request.
import { describe, expect, it } from "vitest";
import { ERA_1_CARDS } from "./era1.ts";
import type { Card } from "./era1.ts";

const DONE: readonly Card[] = [...ERA_1_CARDS];

const SIDE = { lio: "LIO", sae: "SAE" } as const;
const RIVAL = { lio: "SAE", sae: "LIO" } as const;

/** Every object inside `value` (a card's effect as plain JSON), at any depth, triggers and branches included. */
const objectsIn = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(objectsIn);
  if (value === null || typeof value !== "object") return [];
  const object = value as Record<string, unknown>;
  return [object, ...Object.values(object).flatMap(objectsIn)];
};

const stepsOf = (card: Card, op: string) => objectsIn(card.effect).filter((step) => step.op === op);
const text = (card: Card): string => card.text.playerText ?? "";
const capitalised = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);
const sorted = (values: Iterable<number>) => [...new Set(values)].sort((a, b) => a - b);

describe("the cards' player text (#917)", () => {
  it("every card of the eras done so far has one", () => {
    expect(DONE).toHaveLength(29);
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
      for (const cond of objectsIn(card.effect).filter((step) => step.op === "has")) {
        expect(text(card), card.id).toContain(`If ${capitalised(String(cond.marker))} is lasting`);
      }
    }
  });

  it("names the deck of every draw, and the World deck when the rival plays a card that draws from its owner's deck", () => {
    for (const card of DONE) {
      const draws = stepsOf(card, "drawContingency").map((step) => step.side as "lio" | "sae" | "player");
      for (const side of draws) {
        const deck = side === "player" ? "Draw from the playing side's deck." : `draw from ${SIDE[side]}'s deck`;
        expect(text(card).toLowerCase(), card.id).toContain(deck.toLowerCase());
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
      for (const cond of played) {
        expect(text(card).toLowerCase(), card.id).toContain(
          `when ${SIDE[cond.side as "lio" | "sae"]} plays this`.toLowerCase(),
        );
      }
      expect(text(card), card.id).not.toMatch(/played this card/);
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
