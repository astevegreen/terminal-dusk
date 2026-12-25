// #1106, plan step 3c: a card that adds or removes influence says it, side, amount and country, in its rules text and
// its player text (test/fixedWords.ts), and no text claims a change the effect lacks. Every card of the game is checked;
// test cards prove the check, and fixedWordingEra1.test.ts tries the approved sentences. Each change is tied to its
// branch: in the rules text by rulesInOrder.test.ts, and in the player text by test/branches.ts.
import type { Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { ERA_EVENTS } from "./eraEvents.ts";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { wrongFixed } from "./test/fixedWords.ts";
import type { Texts } from "./test/fixedWords.ts";

const add = (side: "lio" | "sae", country: string, amount: number): Step => ({
  op: "addInfluence",
  side,
  country,
  amount,
});
const remove = (side: "lio" | "sae", country: string, amount: number): Step => ({
  op: "removeInfluence",
  side,
  country,
  amount,
});
const card = (effect: Step[], rules: string, playerText: string): Texts => ({
  id: "t",
  effect,
  text: { rules, playerText },
});

/**
 * Words in one card's approved player text (#1106) that stand for the form the check reads: each is read as that form,
 * on that card only, and the card must still say it.
 */
const READ_AS: Readonly<Record<string, readonly [said: string, read: string]>> = {
  "e2-sae-012": ["LIO also loses 1 influence there", "LIO loses 1 influence there"],
  "e2-neu-009": ["a side that sent one adds 2 influence there", "the side that sent one adds 2 influence there"],
  "e3-lio-010": ["Australia and loses 1 in France", "Australia. LIO loses 1 influence in France"],
  "e3-lio-016": ["Both sides lose 1 influence in Iraq", "Each side loses 1 influence in Iraq"],
  "e3-sae-013": ["towards SAE, and SAE adds 3 influence", "towards SAE. SAE adds 3 influence"],
  "e3-neu-008": ["on one action and loses 1 influence", "on one action. LIO loses 1 influence"],
  "e3-neu-005": ["each in the United Kingdom and Italy", "each in United Kingdom and Italy"],
};
const asRead = (c: (typeof FIRST_DECK_CARDS)[number]): Texts => {
  const [said, read] = READ_AS[c.id] ?? ["", ""];
  return { ...c, text: { ...c.text, playerText: c.text.playerText?.replace(said, read) } };
};

/**
 * One card's approved sentences that say its changes under words of their own, which the check can't tie to a branch:
 * Natanz Revealed's "Only SAE does:" and "Neither does:", Annexation of Crimea's two tags in one bracket, Iran
 * Nuclear Deal's "3 (4 if ... is lasting)", which its effect makes as 3 and then 1 more, and Arab Spring's "Yes: that
 * side adds 3" and "No, it backs the old order:", one sentence for both sides' answers (#1106), and Raid on Caracas's
 * "and LIO adds 2", which leaves out the country just named, and "(2 if Precedent set is lasting)", which its effect
 * makes as 1 and then 1 more.
 * Each comes with the changes it says, and the card's own tests play each branch.
 */
const OWN_WORDS: Readonly<Record<string, { said: string; changes: Step[] }>> = {
  "e2-neu-006": {
    said: "Only SAE does: SAE adds 2 influence in Iran. Neither does: LIO adds 1 influence in Iran.",
    changes: [add("sae", "iran", 2), add("lio", "iran", 1)],
  },
  // Annexation of Crimea's bracket hangs on either of two tags, "(3 if Hollow assurance or Precedent set is lasting)";
  // the reader knows one tag only. Its changes are the removal and, in the effect's three branches, 3, 3 and 2.
  "e3-sae-003": {
    said:
      "LIO loses 1 influence in Crimea, and SAE adds 2 there " + "(3 if Hollow assurance or Precedent set is lasting).",
    changes: [remove("lio", "crimea", 1), add("sae", "crimea", 3), add("sae", "crimea", 3), add("sae", "crimea", 2)],
  },
  // Iran Nuclear Deal says one total in a bracket, "3 (4 if Programme revealed is lasting)"; its effect adds 3, then 1
  // more under the tag. The words run on to SAE's 3 on "no", so the card must say that change too.
  "e3-lio-018": {
    said:
      "LIO adds 3 influence in Iran (4 if Programme revealed is lasting), and the score moves 1 towards LIO. " +
      "LIO chooses whether to keep the deal. Yes: Escalation drops by 1, and SAE gets 1 point for placing influence. " +
      "No: SAE adds 3 influence in Iran",
    changes: [add("lio", "iran", 3), add("lio", "iran", 1), add("sae", "iran", 3)],
  },
  "e3-neu-001": {
    said:
      "Yes: that side adds 3 influence in Libya. " +
      "No, it backs the old order: LIO adds 3 influence in Saudi Arabia, and SAE adds 2 in Syria.",
    changes: [add("lio", "libya", 3), add("lio", "saudi-arabia", 3), add("sae", "libya", 3), add("sae", "syria", 2)],
  },
  "ef-lio-003": {
    said:
      "SAE loses 2 influence in Venezuela (or all it has), and LIO adds 2. LIO gets 2 points for placing influence " +
      "in the Americas. Then SAE chooses whether to condemn the raid. Yes: the score moves 1 towards SAE. " +
      "No: SAE adds 1 in Taiwan (2 if Precedent set is lasting).",
    changes: [
      remove("sae", "venezuela", 2),
      add("lio", "venezuela", 2),
      add("sae", "taiwan", 1),
      add("sae", "taiwan", 1),
    ],
  },
};

/** Every fixed change of influence anywhere in `value` (a card's effect), in document order. */
const changesIn = (value: unknown): unknown[] => {
  if (value === null || typeof value !== "object") return [];
  const op = (value as { op?: unknown }).op;
  if (op === "addInfluence" || op === "removeInfluence") return [value];
  return Object.values(value).flatMap(changesIn);
};

describe("the words of a fixed change of influence", () => {
  it("reads one card's approved words in another form only where the card says them", () => {
    for (const [id, [said]] of Object.entries(READ_AS)) {
      expect(FIRST_DECK_CARDS.find((c) => c.id === id)?.text.playerText, id).toContain(said);
    }
  });

  it("every card of the game says each change its effect makes, and no other", () => {
    for (const c of FIRST_DECK_CARDS) {
      const own = OWN_WORDS[c.id];
      if (own === undefined) {
        expect(wrongFixed(asRead(c)), c.id).toEqual([]);
        continue;
      }
      // Without its approved sentences, only their changes are missing: no other claim passes.
      const rest = { ...c, text: { ...c.text, playerText: c.text.playerText?.replace(own.said, "") } };
      const found = wrongFixed(rest).filter((wrong) => wrong !== "player: missing");
      expect(found, c.id).toEqual([]);
    }
  });

  it("the cards that say changes under words of their own say them whole, and make just those changes", () => {
    for (const [id, { said, changes }] of Object.entries(OWN_WORDS)) {
      const card = FIRST_DECK_CARDS.find((c) => c.id === id)!;
      expect(card.text.playerText, id).toContain(said);
      expect(changesIn(card.effect), id).toEqual(changes);
    }
  });

  it("every era's event says each change its effect makes, in the words a player reads", () => {
    for (const { id, effect, text } of ERA_EVENTS) {
      const read = { rules: text.rules, playerText: text.playerText ?? text.rules };
      // Its one text is in the player's words, so only the player-text form of the check fits it.
      const wrong = wrongFixed({ id, effect, text: read }).filter((found) => found.startsWith("player:"));
      expect(wrong, id).toEqual([]);
    }
  });

  it("reads as the templates in deck-plan.md say", () => {
    const steps = [add("lio", "poland", 2), remove("sae", "ukraine", 1)];
    const rules = "Add 2 LIO influence in Poland. Remove 1 SAE influence from Ukraine.";
    const player = "LIO adds 2 influence in Poland and SAE loses 1 influence in Ukraine.";
    expect(wrongFixed(card(steps, rules, player))).toEqual([]);
  });

  it("fails a text that leaves the change out, or gives another side, amount, country or direction", () => {
    const steps = [add("lio", "poland", 2)];
    const rules = "Add 2 LIO influence in Poland.";
    const player = "LIO adds 2 influence in Poland.";
    expect(wrongFixed(card(steps, "Nothing happens.", "Nothing happens."))).toEqual([
      "rules: missing",
      "player: missing",
    ]);
    const all = ["rules: missing", "rules: false", "player: missing", "player: false"];
    const swaps: [string, string][] = [
      ["LIO", "SAE"],
      ["2", "1"],
      ["Poland", "Ukraine"],
    ];
    for (const [from, to] of swaps) {
      expect(wrongFixed(card(steps, rules.replace(from, to), player.replace(from, to))), to).toEqual(all);
    }
    expect(wrongFixed(card(steps, "Remove 2 LIO influence from Poland.", "LIO loses 2 influence in Poland."))).toEqual(
      all,
    );
  });

  it("fails a text that claims a change the effect lacks, or says one twice", () => {
    const rules = "Add 1 LIO influence in Poland.";
    const player = "LIO adds 1 influence in Poland.";
    expect(wrongFixed(card([], rules, player))).toEqual(["rules: false", "player: false"]);
    const twice = card([add("lio", "poland", 1)], `${rules} ${rules}`, `${player} ${player}`);
    expect(wrongFixed(twice)).toEqual(["rules: false", "player: false"]);
  });

  it("takes a role for the side in the player text only where each side's own answer brings its change", () => {
    const steps = [remove("lio", "poland", 1), remove("sae", "poland", 1)];
    const both: Step = { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "a" };
    const refused = steps.map((step, i): Step => {
      return { op: "if", cond: { op: "yes", var: "a", side: i === 0 ? "lio" : "sae" }, then: [], else: [step] };
    });
    const rules = "Remove 1 LIO influence from Poland. Remove 1 SAE influence from Poland.";
    const role = "The side that refused loses 1 influence in Poland.";
    expect(wrongFixed(card([both, ...refused], rules, role))).toEqual([]);
    expect(wrongFixed(card(steps, rules, role))).toContain("player: missing");
  });

  it("reads a draw's 'add 1 if X is lasting' as no change of influence only where the effect adds to the number", () => {
    const rules = "Add 2 LIO influence in Poland.";
    const player = "LIO adds 2 influence in Poland. Then draw, and add 1 if Embassy Bombings is lasting.";
    const bonus: Step = { op: "addToNumber", var: "d", amount: 1 };
    const tagged: Step = { op: "if", cond: { op: "has", marker: "Embassy Bombings" }, then: [bonus] };
    expect(wrongFixed(card([add("lio", "poland", 2), tagged], rules, player))).toEqual([]);
    expect(wrongFixed(card([add("lio", "poland", 2)], rules, player))).toEqual(["player: false"]);
    const two = player.replace("add 1 if", "add 2 if");
    expect(wrongFixed(card([add("lio", "poland", 2), tagged], rules, two))).toEqual(["player: false"]);
  });

  it("reads 'adds 4 influence in X (5 if T is lasting)' only where the effect adds 5 under that tag and 4 without", () => {
    const rules = "Add 5 LIO influence in Poland. Add 4 LIO influence in Poland.";
    const player = "LIO adds 4 influence in Poland (5 if Kosovo War is lasting).";
    const tagged: Step = {
      op: "if",
      cond: { op: "has", marker: "Kosovo War" },
      then: [add("lio", "poland", 5)],
      else: [add("lio", "poland", 4)],
    };
    expect(wrongFixed(card([tagged], rules, player))).toEqual([]);
    const swaps: [string, string][] = [
      ["(5", "(3"],
      ["4 influence", "3 influence"],
      ["Kosovo War", "Korean Crisis"],
      ["Poland", "Serbia"],
      ["LIO", "SAE"],
    ];
    for (const [from, to] of swaps) {
      expect(wrongFixed(card([tagged], rules, player.replace(from, to))), to).toContain("player: false");
    }
    expect(wrongFixed(card([add("lio", "poland", 4)], "Add 4 LIO influence in Poland.", player))).toEqual([
      "player: missing",
      "player: false",
    ]);
  });

  it("reads 'adds 1 in each' as the two countries last named, and no other number of countries", () => {
    const steps = [add("lio", "poland", 2), add("lio", "serbia", 2), add("sae", "poland", 1), add("sae", "serbia", 1)];
    const rules =
      "Add 2 LIO influence in Poland. Add 2 LIO influence in Serbia. Add 1 SAE influence in Poland. Add 1 SAE influence in Serbia.";
    const player = "LIO adds 2 influence in Poland and 2 in Serbia. Nothing more. SAE adds 1 in each.";
    expect(wrongFixed(card(steps, rules, player))).toEqual([]);
    const one = player.replace("in Poland and 2 in Serbia", "in Poland");
    expect(wrongFixed(card(steps, rules, one))).toContain("player: false");
    expect(wrongFixed(card(steps, rules, player.replace("SAE adds 1", "SAE adds 2")))).toContain("player: false");
  });

  it("reads 'in X, and SAE adds 2.' as 2 in X, and a bare amount nowhere else", () => {
    const steps = [remove("lio", "poland", 1), add("sae", "poland", 2)];
    const rules = "Remove 1 LIO influence from Poland. Add 2 SAE influence in Poland.";
    const player = "LIO loses 1 influence in Poland, and SAE adds 2.";
    expect(wrongFixed(card(steps, rules, player))).toEqual([]);
    for (const other of [
      player.replace("SAE adds 2", "SAE adds 1"),
      "LIO loses 1 influence in Poland. SAE adds 2.",
      "LIO loses 1 influence in Poland, and SAE adds 2 and gets 1 point to use.",
    ]) {
      expect(wrongFixed(card(steps, rules, other)), other).toContain("player: false");
    }
  });
});
