// #917: every card's short player text (text.playerText) says what its effect does and nothing it does not: the same
// sides, amounts, branches and Escalation moves, in deck-plan.md's "Player-text guidelines". The rules text stays the
// authority. It covers every card in packages/content/cards: Era 1, 2, 3 and the future cards, and the eras' events,
// whose rules text is what a player reads when the event has no shorter playerText.
// The points are checked in playerTextPoints.test.ts and the named sides in playerTextSides.test.ts.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Card } from "./era1.ts";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { DONE, objectsIn, READ_AS, SIDE, stepsOf, text } from "./test/playerTextCards.ts";

/** How many card files packages/content/cards holds, in all its era folders. */
const cardFiles = (): number => {
  const root = new URL("../cards/", import.meta.url);
  return readdirSync(root).reduce(
    (n, era) => n + readdirSync(new URL(`${era}/`, root)).filter((file) => file.endsWith(".json")).length,
    0,
  );
};

const RIVAL = { lio: "SAE", sae: "LIO" } as const;

/** Every list of steps inside `value` (a card's effect), at any depth: the effect, each branch and each trigger's do. */
const stepListsIn = (value: unknown): Record<string, unknown>[][] => {
  if (value === null || typeof value !== "object") return [];
  const inner = Object.values(value).flatMap(stepListsIn);
  return Array.isArray(value) ? [value as Record<string, unknown>[], ...inner] : inner;
};

const capitalised = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);

/** A draw's "otherwise", said as its own threshold in the card's approved words: the effect checks only the other. */
const OTHERWISE_SAID: Readonly<Record<string, string>> = { "e2-sae-004": "2 or less" };

describe("the cards' player text (#917)", () => {
  it("reads one card's approved words in another form only where the card says them", () => {
    for (const [id, forms] of Object.entries(READ_AS)) {
      const card = DONE.find((c) => c.id === id);
      for (const [said] of forms) expect(card?.text.playerText, id).toContain(said);
    }
  });

  it("every card of the eras done so far has one", () => {
    expect(FIRST_DECK_CARDS).toHaveLength(cardFiles());
    for (const card of DONE) expect(card.text.playerText, card.id).toBeTruthy();
  });

  it("states each Escalation move as 'Escalation rises/drops by N', and none for a card that does not move it", () => {
    for (const card of DONE) {
      const moves = stepsOf(card, "escalate").map((step) => Number(step.by));
      const said = [...text(card).matchAll(/Escalation (rises|drops) by (\d+)/g)].map(
        (match) => (match[1] === "rises" ? 1 : -1) * Number(match[2]),
      );
      expect(said, card.id).toEqual(moves);
      expect((text(card).match(/escalation/gi) ?? []).length, card.id).toBe(moves.length);
      // Escalation moves at once, so it never shares a sentence that has already said "at turn end".
      const late = stepsOf(card, "trigger").some((step) => objectsIn(step.do).some((inner) => inner.op === "escalate"));
      expect(/(?:turn end|end of the turn)[^.]*Escalation/.test(text(card)), card.id).toBe(late);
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

  // Srebrenica and Dayton does the same for whoever plays it, in the words the owner approved (#1106): "Then the side
  // that plays this brokers the peace". ABM Treaty Withdrawal's approved words put the condition after the one step it
  // holds back: "Escalation rises by 1 if LIO plays this". No other card may use such words for "when X plays this".
  const BY_ITS_PLAYER: Readonly<Record<string, string>> = {
    "e1-neu-009": "the side that plays this",
    "e2-lio-004": "Yes: Escalation rises by 1 if LIO plays this, ",
    // The two neutral future cards name the player by role, "the playing side" (#1106).
    "ef-neu-001": "The playing side chooses whether",
    "ef-neu-003": "Last, the playing side gets 2 points for placing influence",
  };
  it("says 'when X plays this' for a card that depends on who played it, never 'If X played this card'", () => {
    for (const card of DONE) {
      // A playedBy branch, not a trigger's filter ("after each later card LIO plays this turn").
      const played = stepsOf(card, "if")
        .map((step) => step.cond as Record<string, unknown>)
        .filter((cond) => cond.op === "playedBy");
      // Either side may be named: "(2 when LIO plays this)" or, for the other branch, "when SAE plays this".
      const own = BY_ITS_PLAYER[card.id];
      if (own !== undefined) expect(text(card), card.id).toContain(own);
      else if (played.length > 0) expect(text(card), card.id).toMatch(/[Ww]hen (LIO|SAE) plays this/);
      expect(text(card), card.id).not.toMatch(/played this card/);
    }
  });

  it("states exactly the draw thresholds its effect checks: 'N or more' for atLeast, 'N or less' for atMost", () => {
    for (const card of DONE) {
      const conds = objectsIn(card.effect).filter((step) => step.op === "atLeast" || step.op === "atMost");
      const checked = conds.map((cond) => `${String(cond.value)} or ${cond.op === "atLeast" ? "more" : "less"}`);
      const said = [...text(card).matchAll(/\b\d+ or (?:more|less)/g)].map((match) => match[0]);
      const otherwise = OTHERWISE_SAID[card.id];
      if (otherwise !== undefined) {
        const draw = objectsIn(card.effect).find((step) => objectsIn(step.cond).some((c) => c.op === "atLeast"));
        expect(draw?.else, card.id).toBeDefined();
        checked.push(otherwise);
      }
      expect([...new Set(said)].sort(), card.id).toEqual([...new Set(checked)].sort());
    }
  });

  // ABM Treaty Withdrawal's condition trails its own step, so what follows it is plainly for either player: its
  // approved words name LIO's points right after, with no "Whoever plays this,".
  const AFTER_A_TRAILING_CONDITION: Readonly<Record<string, string>> = {
    "e2-lio-004": "if LIO plays this, LIO gets 3 points to use on one action",
  };
  // A step after a draw's or a one-side choice's branches happens whatever the result, so it must not read as part of
  // the last branch (the reviewer, #932 and era 2): "Whatever the draw, ..." / "Either way, ...".
  it("says 'Whatever the draw,' or 'Either way,' for a step that follows a draw's or a choice's branches", () => {
    const DOES = new Set([
      "spendPoints",
      "escalate",
      "addInfluence",
      "removeInfluence",
      "moveScore",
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
            // Or the draw's one branch is closed in brackets: "draws from ... (3 or more: it gets 1 point), then gets ...".
            expect(text(card), card.id).toMatch(/[Ww]hatever the draw,|draws from [^.(]*\(\d or more: [^)]*\), then /);
          if (cond.op === "yes" && cond.side === undefined) expect(text(card), card.id).toContain("Either way,");
          // agy on #934: after "When SAE plays this: ...", a step for either player says "Whoever plays this, ...".
          if (cond.op === "playedBy" && step.else === undefined) {
            expect(text(card), card.id).toContain(AFTER_A_TRAILING_CONDITION[card.id] ?? "Whoever plays this,");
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
