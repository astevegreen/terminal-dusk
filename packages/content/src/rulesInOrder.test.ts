// #584 follow-up (#606, then the numbers' follow-up): rulesNumbers.test.ts compares the distinct numbers of each
// kind, so text that gave LIO's "2 less" to SAE, moved a discard to the other side, or swapped what happens under
// "if" and "otherwise" would pass there. This check reads the text's numbers with their sides, in the order the text
// says them, and compares that list with the effect's own, so each number is tied to its side and its branch:
// points spent, Ops swings with their floors, Contingency draws and their thresholds, Escalation moves, discards,
// fixed changes of influence and moves of the score.
import { describe, expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { nameOf } from "./test/spendWords.ts";
import { TWO_QUESTIONS_CARD } from "./test/twoQuestionsDeck.ts";

type Card = (typeof FIRST_DECK_CARDS)[number];
type Step = Record<string, unknown>;

const SIDE: Record<string, string> = { LIO: "lio", SAE: "sae", "either side": "both" };
const DECK: Record<string, string> = { "LIO's": "lio", "SAE's": "sae", "the side that played this card": "player" };

const PATTERN = new RegExp(
  [
    /each spend by (LIO|SAE|either side) is worth (\d+) (more|less)/,
    /(LIO|SAE) spends (\d+) points?/,
    /, or (\d+) (?:points? [a-z ]*?)?if (LIO|SAE) played this card/,
    /never below (\d+)/,
    /draw from (?:(LIO's|SAE's) Contingency deck|the Contingency deck of (the side that played this card))/,
    /(\d+) or (more|less)/,
    /(raise|lower) escalation by (\d+)/,
    /(LIO|SAE) discards (\d+) cards?/,
    /(add|remove) (\d+) (LIO|SAE) influence (?:in|from) ([^.;,()]+?)(?=[.;,()]| and |$)/,
    /move the score track (\d+) steps? towards (LIO|SAE)/,
    /[.;]/,
  ]
    .map((p) => p.source)
    .join("|"),
  "gi",
);

/**
 * What the text says, in order. A "never below N" belongs to every Ops swing before it in the same clause (one floor
 * may cover two swings, as e1-neu-001's did before #1106). The alternative ", or 3 if LIO played this card" goes before the spend it
 * qualifies, as the data asks "did LIO play it?" first; ", or 1 … if SAE played this card" goes after.
 */
function textSays(rules: string): string[] {
  const out: { said: string }[] = [];
  let unfloored: { said: string }[] = [];
  let lastSpend = -1;
  for (const m of rules.matchAll(PATTERN)) {
    const g = m.slice(1);
    if (g[0] !== undefined) {
      const swing = { said: `${SIDE[g[0]]} swing ${g[2] === "less" ? -Number(g[1]) : Number(g[1])}` };
      out.push(swing);
      unfloored.push(swing);
    } else if (g[3] !== undefined) {
      lastSpend = out.push({ said: `${SIDE[g[3]]} spends ${g[4]}` }) - 1;
    } else if (g[5] !== undefined) {
      const side = out[lastSpend]!.said.split(" ")[0];
      const alternative = { said: `${side} spends ${g[5]}` };
      if (g[6] === "LIO") out.splice(lastSpend, 0, alternative);
      else out.push(alternative);
    } else if (g[7] !== undefined) {
      for (const swing of unfloored) swing.said += ` below ${g[7]}`;
      unfloored = [];
    } else if (g[8] !== undefined || g[9] !== undefined) {
      out.push({ said: `draw ${DECK[g[8] ?? g[9]!]}` });
    } else if (g[10] !== undefined) {
      out.push({ said: `at ${g[11] === "more" ? "least" : "most"} ${g[10]}` });
    } else if (g[12] !== undefined) {
      out.push({ said: `escalation ${/^lower/i.test(g[12]) ? -Number(g[13]) : Number(g[13])}` });
    } else if (g[14] !== undefined) {
      out.push({ said: `${SIDE[g[14]]} discards ${g[15]}` });
    } else if (g[16] !== undefined) {
      out.push({ said: `${SIDE[g[18]!]} influence ${/^add/i.test(g[16]) ? "+" : "-"}${g[17]} ${g[19]}` });
    } else if (g[20] !== undefined) {
      out.push({ said: `score ${SIDE[g[21]!]} ${g[20]}` });
    } else unfloored = [];
  }
  return out.map((o) => o.said);
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const only = (branch: unknown): Step | null =>
  Array.isArray(branch) && branch.length === 1 && (branch[0] as Step).op === "if" ? (branch[0] as Step) : null;

/** What a condition says: its thresholds ("at least 4"); markers and who played the card say no number. */
function condSays(cond: unknown): string[] {
  if (cond === null || typeof cond !== "object") return [];
  const c = cond as Step;
  if (c.op === "atLeast") return [`at least ${String(c.value)}`];
  if (c.op === "atMost") return [`at most ${String(c.value)}`];
  return Object.values(c).flatMap(condSays);
}

/** The shortcuts ifSays took since it was last cleared, so the test can pin the cards that need each one. */
const shortcuts: string[] = [];

/**
 * What an `if` says, with the two shapes the text writes more briefly than the data:
 * - "If A or B (or both), X; otherwise, Y" is "if A, X; otherwise if B, X; otherwise, Y" (e3-sae-003): pair them.
 * - "If A, the result needs to be 2 or more; otherwise, 3 or more. If it is, X; otherwise, Y" is "if A, (if 2 or
 *   more, X; otherwise, Y); otherwise, (if 3 or more, X; otherwise, Y)": both thresholds, then X and Y. No card of the
 *   deck takes this one since Stuxnet's new text (#1106); a made-up card with Stuxnet's old words keeps its check.
 * Every other `if` says its condition, then its branch, then its otherwise, each in full: an `if` whose two branches
 * do the same still needs the text to say both.
 */
function ifSays(step: Step): string[] {
  const inner = only(step.else);
  if (inner !== null && same(inner.then, step.then)) {
    shortcuts.push("paired");
    return ifSays({ ...step, cond: [step.cond, inner.cond], else: inner.else });
  }
  const [a, b] = [only(step.then), only(step.else)];
  if (a !== null && b !== null && same(a.then, b.then) && same(a.else, b.else)) {
    shortcuts.push("nested");
    const conds = [...condSays(step.cond), ...condSays(a.cond), ...condSays(b.cond)];
    return [...conds, ...effectSays(a.then), ...effectSays(a.else)];
  }
  return [...condSays(step.cond), ...effectSays(step.then), ...effectSays(step.else)];
}

/** What the effect does, in document order, in the same words as `textSays`. */
function effectSays(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(effectSays);
  if (value === null || typeof value !== "object") return [];
  const step = value as Step;
  const side = String(step.side);
  if (step.op === "spendPoints") return [`${side} spends ${String(step.amount)}`];
  if (step.hook === "opsValue") {
    return [`${side} swing ${String(step.add)}${step.min === undefined ? "" : ` below ${String(step.min)}`}`];
  }
  if (step.op === "drawContingency") return [`draw ${side}`];
  if (step.op === "escalate") return [`escalation ${String(step.by)}`];
  if (step.op === "discardFromHand") return [`${side} discards ${String(step.count)}`];
  if (step.op === "addInfluence" || step.op === "removeInfluence") {
    const sign = step.op === "addInfluence" ? "+" : "-";
    return [`${side} influence ${sign}${String(step.amount)} ${nameOf(String(step.country))}`];
  }
  if (step.op === "moveScore") return [`score ${String(step.towards)} ${String(step.by)}`];
  if (step.op === "if") return ifSays(step);
  return Object.values(step).flatMap(effectSays);
}

/** The check itself: the same list in the same order. */
const agrees = (card: Card, rules: string = card.text.rules): boolean => same(textSays(rules), effectSays(card.effect));

const card = (id: string): Card => FIRST_DECK_CARDS.find((c) => c.id === id)!;
const swapSides = (rules: string): string =>
  rules.replaceAll(/\b(LIO|SAE)\b/g, (side) => (side === "LIO" ? "SAE" : "LIO"));
/** `id`'s text with `from` replaced by `to`, checked to be there, so a reworded card fails loudly here. */
function edited(id: string, from: string, to: string, rules = card(id).text.rules): string {
  expect(rules, id).toContain(from);
  return rules.replace(from, to);
}
/** What kind of number a said item is: "lio swing -1 below 1" is a swing, "draw player" a draw. */
const kind = (said: string): string =>
  said
    .replace(/^(lio|sae|both) /, "")
    .replace(/ (lio|sae|player)$/, "")
    .replace(/ [+-]?\d+.*$/, "");

describe("each card's rules text gives each number to the right side, in the right branch", () => {
  it("every card's text and effect agree, in order", () => {
    const kinds = new Set<string>();
    let checked = 0;
    for (const c of FIRST_DECK_CARDS) {
      const said = effectSays(c.effect);
      expect(textSays(c.text.rules), `${c.id}: ${c.text.rules}`).toEqual(said);
      for (const s of said) kinds.add(kind(s));
      if (said.length > 0) checked++;
    }
    // Most cards say a number, and every kind turns up; a pattern that stopped matching would leave fewer.
    expect(checked).toBeGreaterThan(80);
    expect([...kinds].sort()).toEqual([
      "at least",
      "at most",
      "draw",
      "escalation",
      "influence",
      "score lio",
      "score sae",
      "spends",
      "swing",
    ]);
  });

  it("reads a card that asks each side its own question, written 'LIO: ...? SAE: ...?' (#1106)", () => {
    expect(textSays(TWO_QUESTIONS_CARD.text.rules)).toEqual(effectSays(TWO_QUESTIONS_CARD.effect));
    expect(agrees(TWO_QUESTIONS_CARD, swapSides(TWO_QUESTIONS_CARD.text.rules))).toBe(false);
  });

  it("takes each shortcut only for the card whose text needs it", () => {
    // A shortcut says one branch once, so a new card of the same shape whose text dropped a branch would pass: such a
    // card must be added here on purpose, after reading its text.
    const takenBy: Record<string, string[]> = {};
    for (const c of FIRST_DECK_CARDS) {
      shortcuts.length = 0;
      effectSays(c.effect);
      for (const s of new Set(shortcuts)) (takenBy[s] ??= []).push(c.id);
    }
    expect(takenBy).toEqual({ paired: ["e2-sae-014", "e3-sae-003"] });
  });

  it("fails a card whose text gives LIO's swing to SAE and SAE's to LIO", () => {
    // e1-neu-001: "LIO is worth 2 less … or 1 less … SAE is worth 1 less"; the distinct-number check passes the swap.
    expect(agrees(card("e1-neu-001"), swapSides(card("e1-neu-001").text.rules))).toBe(false);
  });

  // A made-up card with Rwandan Genocide's words before #1106: one floor covers both sides' swings.
  it("reads one 'never below' at a clause's end as the floor of both swings in it", () => {
    const swing = (side: string, add: number) => ({ mod: { hook: "opsValue", side, add, min: 1 } });
    const made = { ...card("e1-lio-002"), effect: [swing("lio", -2), swing("sae", -1)] } as unknown as Card;
    const rules = "For the rest of this turn, each spend by LIO is worth 2 less and each spend by SAE is worth 1 less";
    expect(agrees(made, `${rules} (never below 1).`)).toBe(true);
    expect(agrees(made, `${rules}.`)).toBe(false);
    expect(agrees(made, swapSides(`${rules} (never below 1).`))).toBe(false);
  });

  it("fails a card whose text swaps what happens under 'if' and 'otherwise'", () => {
    // e1-lio-002: "If yes, SAE spends 1 point …; if no, … remove 1 LIO influence from Ukraine".
    const answers = /If yes, (.*); if no, (.*)\.$/;
    const rules = card("e1-lio-002").text.rules;
    expect(rules).toMatch(answers);
    expect(agrees(card("e1-lio-002"), rules.replace(answers, "If yes, $2; if no, $1."))).toBe(false);
  });

  it("fails e3-sae-003 with its 'if marker' branches swapped, or a spend on the wrong side", () => {
    const swapped = edited("e3-sae-003", "add 3 SAE influence in Crimea", "XX");
    const back = edited("e3-sae-003", "add 2 SAE influence in Crimea", "add 3 SAE influence in Crimea", swapped);
    expect(agrees(card("e3-sae-003"), back.replace("XX", "add 2 SAE influence in Crimea"))).toBe(false);
    expect(agrees(card("e3-sae-003"), edited("e3-sae-003", "SAE spends", "LIO spends"))).toBe(false);
    expect(agrees(card("e3-sae-003"), swapSides(card("e3-sae-003").text.rules))).toBe(false);
  });

  it("fails a card whose text gives 'or 1 if LIO played this card' to the other player", () => {
    // e1-sae-004: Crimea's old text had this form; Second Chechen War still does.
    const rules = edited("e1-sae-004", "or 1 if LIO played", "or 1 if SAE played");
    expect(agrees(card("e1-sae-004"), rules)).toBe(false);
  });

  // A made-up card with Stuxnet's words before #1106: one draw with a threshold that a lasting tag lowers.
  it("fails a card whose text swaps its two thresholds between 'if' and 'otherwise'", () => {
    const spend = (side: string, amount: number) => ({ op: "spendPoints", side, amount });
    const draw = (value: number) => ({
      op: "if",
      cond: { op: "atLeast", var: "d", value },
      then: [spend("lio", 2)],
      else: [spend("sae", 1)],
    });
    const effect = [
      { op: "drawContingency", side: "lio", bind: "d" },
      { op: "if", cond: { op: "has", marker: "programme revealed" }, then: [draw(2)], else: [draw(3)] },
    ];
    const made = { ...card("e1-lio-002"), effect } as unknown as Card;
    const rules =
      "Draw from LIO's Contingency deck. If Programme revealed is lasting, the result needs to be 2 or more; " +
      "otherwise, 3 or more. If it is, LIO spends 2 points on actions; otherwise, SAE spends 1 point on actions.";
    expect(agrees(made, rules)).toBe(true);
    // The distinct-number check passes the swap.
    expect(agrees(made, rules.replace("2 or more; otherwise, 3 or more", "3 or more; otherwise, 2 or more"))).toBe(
      false,
    );
  });

  it("fails a card whose text draws from the wrong deck, or draws in the wrong branch", () => {
    const wrongDeck = edited("e1-sae-005", "SAE's Contingency deck", "LIO's Contingency deck");
    expect(agrees(card("e1-sae-005"), wrongDeck)).toBe(false);
    // e2-lio-011: the draw and its "4 or more" belong under "If yes", not "if no".
    const yes = /If yes, (\(.*\)); if no, (lower Escalation by 1)/;
    const rules = card("e2-lio-011").text.rules;
    expect(rules).toMatch(yes);
    expect(agrees(card("e2-lio-011"), rules.replace(yes, "If yes, $2; if no, $1"))).toBe(false);
  });

  // A made-up card: no card of the deck makes a side discard since Ghost Stories left (#1106).
  it("fails a card whose text gives a discard to the wrong side", () => {
    const effect = [{ op: "discardFromHand", side: "sae", count: 1 }];
    const made = { ...card("e1-lio-002"), effect } as unknown as Card;
    expect(agrees(made, "SAE discards 1 card at random.")).toBe(true);
    expect(agrees(made, "LIO discards 1 card at random.")).toBe(false);
    expect(agrees(made, "SAE discards 2 cards at random.")).toBe(false);
  });

  it("fails a card whose text moves an Escalation move out of its place", () => {
    // e1-lio-002 lowers Escalation after SAE's point, not before LIO's first influence.
    const rules = edited("e1-lio-002", ", then lower Escalation by 1", "");
    expect(agrees(card("e1-lio-002"), `Lower Escalation by 1. ${rules}`)).toBe(false);
  });

  it("fails a card whose text leaves the floor off one of two swings in different clauses", () => {
    // e1-neu-001: LIO's swing and SAE's each say "never below 1"; the later floor does not cover the first swing.
    const rules = edited("e1-neu-001", "is worth 1 less (never below 1)). If SAE", "is worth 1 less). If SAE");
    expect(agrees(card("e1-neu-001"), rules)).toBe(false);
  });

  it("an 'if' whose branches do the same still needs the text to say both", () => {
    // e1-sae-012's draw with SAE's 1 in both branches: text naming that spend in one branch only fails.
    const both = { op: "spendPoints", side: "sae", amount: 1 };
    const inBoth = (s: Step): Step => (s.op === "if" ? { ...s, then: [both], else: [both] } : s);
    const effect = (card("e1-sae-012").effect as Step[]).map((s) =>
      s.op === "if" ? { ...s, then: (s.then as Step[]).map(inBoth) } : s,
    );
    const changed = { ...card("e1-sae-012"), effect } as Card;
    const once = edited("e1-sae-012", "; otherwise, SAE spends 3 points on one action", "");
    expect(agrees(changed, once)).toBe(false);
    const said = "SAE spends 1 point on actions";
    expect(agrees(changed, once.replace(said, `${said}; otherwise, ${said}`))).toBe(true);
  });

  // A made-up card puts a move of the score in each branch, to prove the check (#1106).
  it("fails a text that moves the score towards the wrong side, by the wrong number or in the wrong branch", () => {
    const effect = [
      {
        op: "if",
        cond: { op: "playedBy", side: "lio" },
        then: [{ op: "moveScore", towards: "lio", by: 2 }],
        else: [{ op: "moveScore", towards: "sae", by: 1 }],
      },
    ];
    const made = { ...card("e1-lio-002"), effect } as unknown as Card;
    const [two, one] = ["move the score track 2 steps towards LIO", "move the score track 1 step towards SAE"];
    expect(agrees(made, `If LIO played this card, ${two}; otherwise, ${one}.`)).toBe(true);
    expect(agrees(made, `If LIO played this card, ${one}; otherwise, ${two}.`)).toBe(false);
    expect(agrees(made, `If LIO played this card, ${two.replace("2", "1")}; otherwise, ${one}.`)).toBe(false);
    expect(agrees(made, `If LIO played this card, ${two.replace("LIO", "SAE")}; otherwise, ${one}.`)).toBe(false);
  });

  // A made-up card puts a change in each branch of a draw, to prove the check (#1106).
  it("fails a text that gives a fixed change of influence to the wrong side, country, amount or branch", () => {
    const step = (op: string, side: string, country: string, amount: number) => ({ op, side, country, amount });
    const effect = [
      step("addInfluence", "lio", "poland", 2),
      { op: "drawContingency", side: "lio", bind: "d" },
      {
        op: "if",
        cond: { op: "atLeast", var: "d", value: 4 },
        then: [step("removeInfluence", "sae", "ukraine", 1)],
        else: [step("addInfluence", "sae", "belarus", 1)],
      },
    ];
    const made = { ...card("e1-lio-002"), effect } as unknown as Card;
    const rules =
      "Add 2 LIO influence in Poland. Draw from LIO's Contingency deck. If the result is 4 or more, remove 1 SAE " +
      "influence from Ukraine; otherwise, add 1 SAE influence in Belarus.";
    expect(textSays(rules)).toEqual(effectSays(effect));
    const wrong = [
      swapSides(rules),
      rules.replace("Poland", "Romania"),
      rules.replace("Add 2", "Add 1"),
      rules.replace(
        "remove 1 SAE influence from Ukraine; otherwise, add 1 SAE influence in Belarus",
        "add 1 SAE influence in Belarus; otherwise, remove 1 SAE influence from Ukraine",
      ),
      rules.replace("Add 2 LIO influence in Poland. ", ""),
    ];
    for (const text of wrong) expect(agrees(made, text), text).toBe(false);
  });
});
