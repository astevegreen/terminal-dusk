// #917: every card's short player text (text.playerText) says what its effect does and nothing it does not: the same
// sides, amounts, branches and Escalation moves, in deck-plan.md's "Player-text guidelines". The rules text stays the
// authority. It covers every card in packages/content/cards: Era 1, 2, 3 and the future cards, and the eras' events,
// whose rules text is what a player reads when the event has no shorter playerText.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Card } from "./era1.ts";
import { ERA_EVENTS } from "./eraEvents.ts";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { POINTS_SAID, SWING_ONLY } from "./test/spendWords.ts";

/** Each event as the checks read a card: its words are its player text, or its rules text without one. */
const EVENTS: readonly Card[] = ERA_EVENTS.map((event) => ({
  ...event,
  ops: 1,
  affiliation: "neutral" as const,
  text: { ...event.text, playerText: event.text.playerText ?? event.text.rules },
}));

const DONE: readonly Card[] = [...FIRST_DECK_CARDS, ...EVENTS];

/** Texts whose one amount carries its other value in a bracket: "gets 3 points (4 if ... is lasting) for placing". */
const BRACKETED_AMOUNT: readonly string[] = ["e2-neu-002", "e2-lio-007"];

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

/**
 * Words in one card's approved player text (#1106) that stand for the form the checks below read: each is read as that
 * form, on that card only, and the card must still say it.
 */
const READ_AS: Readonly<Record<string, readonly (readonly [said: string, read: string])[]>> = {
  "e2-sae-001": [
    ["LIO: trust the informant?", "LIO chooses whether to trust the informant."],
    ["3 points to use (2 when LIO plays this)", "3 points to use on one action (2 when LIO plays this)"],
  ],
  "e2-sae-003": [
    [
      "4 points (3 when LIO plays this) for placing influence",
      "4 points for placing influence (3 when LIO plays this)",
    ],
  ],
  "e2-lio-015": [
    [", then gets 3 points", " and gets 3 points"],
    ["3 points to place in the same way", "3 points for placing influence in the same way"],
  ],
  "e2-neu-009": [["A side that didn't gets", "the side that did not gets"]],
  "e3-sae-004": [["LIO may send weapons.", "LIO chooses whether to send weapons."]],
  // Iran Nuclear Deal's last words leave "influence" out: the answer before them has just said it in full.
  "e3-lio-018": [["LIO gets 1 point for placing.", "LIO gets 1 point for placing influence."]],
  // AI Compute Race asks each side its own question (#1106), so its approved words name both.
  "e3-neu-007": [
    [
      "Both secretly choose: LIO whether to publish its models, SAE whether to copy.",
      "Both sides secretly choose whether to publish models or copy them.",
    ],
  ],
  // The owner's words of 25 Dec 2026: with "Either way" in front, the full form goes past 280 characters.
  "e3-neu-005": [["1 point for placing at the turn's end", "1 point for placing influence at the turn's end"]],
  // Open-Weight Model Leak says each amount once after the first "1 point to use" (#1106).
  "ef-neu-001": [
    ["then the playing side gets 3.", "then the playing side gets 3 points to use on one action."],
    ["it gets 2 points to use.", "it gets 2 points to use on one action."],
    [
      "the rival gets 1 point, then the playing side gets 2.",
      "the rival gets 1 point to use, then the playing side gets 2 points to use on one action.",
    ],
  ],
};

const text = (card: Card): string =>
  (READ_AS[card.id] ?? []).reduce((words, [said, read]) => words.replace(said, read), card.text.playerText ?? "");
const capitalised = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);

/** How many times each value occurs, as sorted "value x count" pairs: a multiset, so a second spend of one size counts. */
const counted = (values: readonly number[]): string[] => {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0] - b[0]).map(([value, count]) => `${value} x${count}`);
};

/**
 * An Ops swing in the plainer words the owner approved on 24 Dec 2026 (deck-plan.md): "1 extra point each time it spends
 * points this turn", "1 point fewer each time ...", "2 points fewer each time instead", and the short forms of long
 * cards: "1 fewer each time it spends this turn", "the same 1 point fewer". Never a spend.
 */
const SWING =
  /\b(\d+) (extra points?|points? fewer|fewer) each time (?:it spends (?:points )?this turn|instead)|\bthe same (\d+) (point fewer)/g;

const withoutSwings = (card: Card): string => text(card).replace(SWING, "");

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

/** A draw's "otherwise", said as its own threshold in the card's approved words: the effect checks only the other. */
const OTHERWISE_SAID: Readonly<Record<string, string>> = { "e2-sae-004": "2 or less" };

/** A move of the score by who played the card, "(1 when SAE plays this)": the bracket there is no amount of points. */
const SCORE_BY_PLAYER = /(score moves \d+ towards (?:LIO|SAE)) \(\d+ when (?:LIO|SAE) plays this\)/g;

/** Long cards that say "gets 1 point" without "to use", to stay within 280 characters (owner, 24 Dec 2026). SARS says
 * it of the side that did not hide the outbreak: "A side that didn't gets 1 point." October 7 and Gaza's approved words
 * say "2 points for placing in the Middle East and North Africa", without "influence", and Full-Scale Invasion's
 * "1 point for placing in Europe". */
const SHORT_FORM: readonly string[] = ["e2-neu-003", "e2-sae-001", "e3-neu-009", "e3-sae-004"];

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

  // Open-Weight Model Leak asks whichever side plays it, in the words the owner approved (#1106).
  const PLAYING_SIDE_CHOOSES: Readonly<Record<string, string>> = { "ef-neu-001": "The playing side chooses whether" };
  it("says who chooses: 'X chooses whether', or 'Both sides secretly choose whether'", () => {
    for (const card of DONE) {
      const who = stepsOf(card, "choose").map((step) => step.who as "lio" | "sae" | "both");
      let says = who.map((w) => (w === "both" ? "Both sides secretly choose whether" : `${SIDE[w]} chooses whether`));
      const playing = PLAYING_SIDE_CHOOSES[card.id];
      if (playing !== undefined) {
        // The one step asks each side only when that side played the card.
        expect(card.effect, card.id).toMatchObject([
          {
            op: "if",
            cond: { op: "playedBy", side: "lio" },
            then: [{ op: "choose", who: "lio" }, { op: "if" }],
            else: [{ op: "choose", who: "sae" }, { op: "if" }],
          },
        ]);
        expect(text(card), card.id).toContain(playing);
        says = [];
      }
      expect(
        [...text(card).matchAll(/(Both sides secretly|LIO|SAE) chooses? whether/g)].map((m) => m[0]),
        card.id,
      ).toEqual(says);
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

  // A card that asks both sides names its spender by role ("that side", "its rival", "each side", "the side that
  // refused"), never as LIO or SAE: its effect must spend for both sides, and its text must not name one side a spender.
  // Rwandan Genocide asks both sides and gives neither points (#1106): each side that helps adds influence. So does
  // Arab Spring, whichever way each side answers.
  const ASKS_BOTH_NO_POINTS: readonly string[] = ["e1-neu-001", "e3-neu-001"];
  const LARGER_SWING = /\b(?:LIO|SAE) gets \d+ points fewer each time instead/g;
  // Natanz Revealed asks both sides, and only SAE can get a point from it, so its approved words name SAE (#1106).
  const ASKS_BOTH_ONE_SPENDER: Readonly<Record<string, { side: "lio" | "sae"; said: string }>> = {
    "e2-neu-006": { side: "sae", said: "Only LIO does: SAE gets 1 point to use." },
  };
  // AI Compute Race's two answers differ by side, so its approved words name LIO and SAE, in these sentences only.
  const ASKS_BOTH_BY_NAME: Readonly<Record<string, readonly string[]>> = {
    "e3-neu-007": [
      "Publish: LIO gets 2 points to use on one action.",
      "Copy: if LIO published, the score moves 1 towards SAE and SAE gets 1 point to use;",
      "No copy: SAE gets 1 point to use.",
    ],
  };
  it("names the spenders of a card that asks both sides by role, and its effect makes both sides spend", () => {
    const ROLE = /that side|its rival|each side|the other|the side that|\ba backer\b|\bit gets/;
    for (const card of DONE.filter((c) => stepsOf(c, "choose").some((step) => step.who === "both"))) {
      const spenders = new Set(stepsOf(card, "spendPoints").map((step) => step.side));
      const one = ASKS_BOTH_ONE_SPENDER[card.id];
      const both = ASKS_BOTH_NO_POINTS.includes(card.id) ? [] : ["lio", "sae"];
      expect([...spenders].sort(), card.id).toEqual(one === undefined ? both : [one.side]);
      const named = ASKS_BOTH_BY_NAME[card.id];
      if (named !== undefined) {
        // Outside these sentences it names neither side as a spender.
        const rest = named.reduce((words, sentence) => {
          expect(words, card.id).toContain(sentence);
          return words.replace(sentence, "");
        }, text(card));
        expect(rest, card.id).not.toMatch(/\b(?:LIO|SAE)\b[^.;]* gets\b/);
        continue;
      }
      expect(text(card), card.id).toMatch(one === undefined ? ROLE : one.said);
      // Without points to give, such a card names LIO only for its larger swing, "LIO gets 2 points fewer ... instead".
      let said = ASKS_BOTH_NO_POINTS.includes(card.id) ? text(card).replace(LARGER_SWING, "") : text(card);
      said = said.replace(one?.said ?? "", "");
      expect(said, card.id).not.toMatch(/\b(?:LIO|SAE)(?:, then (?:LIO|SAE),)? gets\b/);
    }
  });

  it("names as spenders exactly the sides its effect makes spend", () => {
    for (const card of DONE.filter((c) => !stepsOf(c, "choose").some((step) => step.who === "both"))) {
      const spenders = new Set(stepsOf(card, "spendPoints").map((step) => SIDE[step.side as "lio" | "sae"]));
      // "LIO gets 1 point", "LIO gets points for placing influence: ...", "SAE, then LIO, gets", "each side gets".
      const spends = withoutSwings(card);
      const named = new Set([...spends.matchAll(/\b(LIO|SAE) gets (?:\d+ (?:more )?)?points?\b/g)].map((m) => m[1]!));
      for (const m of spends.matchAll(/\b(LIO|SAE), then (LIO|SAE), gets \d+ point/g)) named.add(m[1]!).add(m[2]!);
      // "LIO adds 2 influence in Poland and gets 2 points": one side does both, with no other side named between.
      const addsAndGets = /\b(LIO|SAE) adds (?:(?!LIO|SAE)[^.;:])*? and gets \d+ (?:more )?points?\b/g;
      for (const m of spends.matchAll(addsAndGets)) named.add(m[1]!);
      // The event's order between the two sides stands between the words: "each side, ... (SAE if level), gets".
      const both = /each side(?: gets|, the one behind on the score first \(SAE if level\), gets) \d+ point/;
      // "the playing side gets 2 points" is either side's spend.
      if (both.test(spends) || /the playing side gets \d/.test(spends)) {
        ["LIO", "SAE"].forEach((side) => named.add(side));
      }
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
