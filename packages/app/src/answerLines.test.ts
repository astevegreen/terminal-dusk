// The nine yes/no cards that had a bare Yes and No now show their own labels (#821), each restating the card's rules text.
import { firstDeckCardRules, firstDeckQuestionCards } from "@terminal-dusk/host/first-deck";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { answerLines, worthNow } from "./answerLines.ts";

const SIDES: readonly Side[] = ["lio", "sae"];
/** Rwandan Genocide's Yes, for `side` (#1106): the influence it adds, and what helping costs, more for LIO. */
const HELPS = (side: string): string =>
  `${side} adds 1 influence in Rwanda, then each of its spends is worth 1 less this turn (never below 1). If Intervention fatigue is lasting and LIO says yes, LIO's are worth 2 less instead.`;

/** Natanz Revealed's two labels for each side: a Yes or a No does something else for LIO than for SAE. */
const NATANZ: Record<Side, readonly [string, string]> = {
  lio: [
    "If SAE presses on too, the score moves 1 towards LIO. If not, SAE spends 1 point on actions.",
    "If SAE presses on, SAE adds 2 influence in Iran. If not, LIO adds 1 influence in Iran.",
  ],
  sae: [
    "If LIO presses on too, the score moves 1 towards LIO. If not, SAE adds 2 influence in Iran.",
    "If LIO presses on, SAE spends 1 point on actions. If not, LIO adds 1 influence in Iran.",
  ],
};
/** Mumbai Attacks' two labels, for `side`, whose rival is `rival`. */
const MUMBAI = (side: string, rival: string): readonly [string, string] => [
  `If ${rival} says yes too, Escalation drops by 1. Either way, ${side} adds 2 influence in Pakistan.`,
  `${side} spends 1 point on actions outside East and South Asia.`,
];

/** COVID-19's two labels, for `side`, whose rival is `rival`. */
const VACCINES = (side: string, rival: string): readonly [string, string] => [
  `${side} spends 2 points placing influence. If ${rival} keeps its vaccines, the score moves 1 towards ${side}.`,
  `${side} spends 3 points on one action. If ${rival} shares, the score moves 1 towards ${rival}.`,
];
/** October 7 and Gaza's two labels: what `rival` gets for each answer. */
const CEASEFIRE = (rival: string): readonly [string, string] => [
  `${rival} spends 1 point placing influence. If ${rival} presses too, Escalation drops by 1.`,
  `${rival} spends 2 points placing influence in the Middle East and North Africa, at most 1 in each country.`,
];
/** AI Compute Race's two labels for each side: LIO publishes or not, SAE copies or not. */
const COMPUTE: Record<Side, readonly [string, string]> = {
  lio: [
    "LIO spends 2 points on one action. SAE spends 1 point on actions either way. If SAE copies, the score also moves 1 towards SAE.",
    "LIO keeps its models closed. If SAE tries to copy, the score moves 1 towards LIO; if not, SAE spends 1 point on actions.",
  ],
  sae: [
    "If LIO published, the score moves 1 towards SAE and SAE spends 1 point on actions. If not, the score moves 1 towards LIO.",
    "SAE spends 1 point on actions.",
  ],
};

/** [card, answering side, the Yes label, the No label] */
const ROWS: readonly (readonly [string, Side, string, string])[] = [
  ["e1-neu-001", "lio", HELPS("LIO"), "Nothing happens."],
  ["e1-neu-001", "sae", HELPS("SAE"), "Nothing happens."],
  ["e1-neu-002", "lio", "LIO adds 3 influence in South Korea.", "LIO spends 1 point on actions."],
  [
    "e1-neu-004",
    "lio",
    "If SAE says yes too, Escalation drops by 1. If not, the score moves 1 towards LIO, and SAE spends 1 point placing influence.",
    "LIO spends 1 point placing influence. If SAE says yes, the score moves 1 towards SAE. If not, SAE spends 1 point placing influence too.",
  ],
  [
    "e1-neu-004",
    "sae",
    "If LIO says yes too, Escalation drops by 1. If not, the score moves 1 towards SAE, and LIO spends 1 point placing influence.",
    "SAE spends 1 point placing influence. If LIO says yes, the score moves 1 towards LIO. If not, LIO spends 1 point placing influence too.",
  ],
  [
    "e1-neu-008",
    "lio",
    "At the end of this turn, LIO spends 3 points placing influence.",
    "LIO spends 3 points on one action.",
  ],
  [
    "e1-neu-010",
    "lio",
    "On a Contingency draw of 3 or more, LIO adds 3 influence in South Africa.",
    "LIO spends 1 point on actions.",
  ],
  [
    "e1-neu-010",
    "sae",
    "On a Contingency draw of 3 or more, SAE adds 3 influence in South Africa.",
    "SAE spends 1 point on actions.",
  ],
  [
    "e2-neu-003",
    "lio",
    "Each of its spends is worth 1 more for the rest of the turn. On a Contingency draw of 4 or more, SAE spends 2 points on one action first.",
    "LIO spends 1 point on actions.",
  ],
  [
    "e2-neu-003",
    "sae",
    "Each of its spends is worth 1 more for the rest of the turn. On a Contingency draw of 4 or more, LIO spends 2 points on one action first.",
    "SAE spends 1 point on actions.",
  ],
  [
    "e3-neu-001",
    "lio",
    "LIO backs the protesters and adds 3 influence in Libya.",
    "LIO backs the old order and adds 3 influence in Saudi Arabia.",
  ],
  [
    "e3-neu-001",
    "sae",
    "SAE backs the protesters and adds 3 influence in Libya.",
    "SAE backs the old order and adds 2 influence in Syria.",
  ],
  ["e3-neu-002", "lio", ...VACCINES("LIO", "SAE")],
  ["e3-neu-002", "sae", ...VACCINES("SAE", "LIO")],
  ["e3-neu-007", "lio", ...COMPUTE.lio],
  ["e3-neu-007", "sae", ...COMPUTE.sae],
  ["e3-neu-009", "lio", ...CEASEFIRE("SAE")],
  ["e3-neu-009", "sae", ...CEASEFIRE("LIO")],
  [
    "e2-neu-001",
    "lio",
    "LIO spends 3 points on one action, then SAE spends 1 point placing influence.",
    "LIO spends 2 points on one action.",
  ],
  [
    "e2-neu-007",
    "lio",
    "LIO spends 2 points on one action, and SAE adds 2 influence in Serbia. Lasting: Precedent set.",
    "LIO adds 1 influence in Serbia, then spends 1 point placing influence.",
  ],
  ["e2-neu-006", "lio", ...NATANZ.lio],
  ["e2-neu-006", "sae", ...NATANZ.sae],
  ["e2-neu-009", "lio", ...MUMBAI("LIO", "SAE")],
  ["e2-neu-009", "sae", ...MUMBAI("SAE", "LIO")],
  ["e3-lio-015", "sae", "Add 2 SAE influence in Ukraine.", "Add 2 SAE influence in Crimea."],
  [
    "e3-lio-002",
    "lio",
    "Draw from LIO's Contingency deck, then if the result is 4 or more, move the score track 1 step towards LIO, then LIO spends 1 point placing influence; otherwise, add 2 SAE influence in Pakistan.",
    "Add 3 LIO influence in Pakistan.",
  ],
  ["e3-lio-017", "lio", "Move the score track 1 step towards SAE.", "Add 3 SAE influence in Libya."],
  [
    "e3-lio-018",
    "lio",
    "Lower Escalation by 1, then SAE spends 1 point placing influence.",
    "Add 3 SAE influence in Iran, then LIO spends 1 point placing influence.",
  ],
  // The Leaks has its own labels: its rules text's "no" part reads stiffly on a button (#1106).
  [
    "e3-sae-005",
    "lio",
    "SAE spends 2 points placing influence.",
    "SAE sees your hand, LIO loses 1 influence in Germany, and SAE adds 2 influence in Brazil.",
  ],
  [
    "e3-sae-009",
    "sae",
    "Add 3 SAE influence in South Africa.",
    "Add 2 SAE influence in Brazil, then add 1 SAE influence in India.",
  ],
  [
    "e3-sae-013",
    "lio",
    "Add 3 LIO influence in Greece, then SAE spends 1 point placing influence.",
    "LIO spends 1 point on actions.",
  ],
  ["e3-neu-008", "sae", "Move the score track 1 step towards SAE.", "SAE spends 1 point on actions."],
  [
    "e3-lio-009",
    "lio",
    "Add 3 LIO influence in Turkey.",
    "Add 2 LIO influence in Finland, then LIO spends 1 point placing influence.",
  ],
  [
    "e3-sae-011",
    "lio",
    "Move the score track 1 step towards LIO, then at the end of this turn, SAE spends 1 point placing influence.",
    "Add 1 LIO influence in Taiwan.",
  ],
  // South China Sea Islands and Populist Wave have their own labels: their draws read stiffly on a button (#1106).
  [
    "e3-sae-014",
    "lio",
    "Draw from your Contingency deck: on 4 or more, LIO adds 1 influence in Taiwan; otherwise the score moves 1 towards SAE.",
    "Nothing happens.",
  ],
  [
    "e3-neu-005",
    "sae",
    "Draw from the playing side's Contingency deck: on 4 or more, the score moves 1 towards SAE; otherwise LIO spends 1 point on actions.",
    "Nothing happens.",
  ],
  // The future cards' questions (#1106).
  ["ef-lio-001", "lio", "Add 2 LIO influence in Ukraine.", "Add 3 LIO influence in Poland."],
  [
    "ef-sae-001",
    "lio",
    "Add 3 SAE influence in India, then SAE spends 1 point on actions.",
    "SAE spends 2 points on one action.",
  ],
  [
    "ef-sae-002",
    "lio",
    "SAE spends 1 point on actions.",
    "Remove 1 LIO influence from Poland, then add 2 SAE influence in Poland.",
  ],
  [
    "ef-neu-001",
    "lio",
    "SAE spends 1 point on actions, then LIO spends 3 points on one action.",
    "Draw from your Contingency deck. 4 or more: LIO spends 2 points on one action. Otherwise: SAE spends 1 point on actions, then LIO spends 2 points on one action.",
  ],
  [
    "ef-neu-001",
    "sae",
    "LIO spends 1 point on actions, then SAE spends 3 points on one action.",
    "Draw from your Contingency deck. 4 or more: SAE spends 2 points on one action. Otherwise: LIO spends 1 point on actions, then SAE spends 2 points on one action.",
  ],
  // Raid on Caracas has its own labels: the automatic "No" says "add 1 SAE influence in Taiwan" twice over.
  [
    "ef-lio-003",
    "sae",
    "The score moves 1 towards SAE.",
    "SAE adds 1 influence in Taiwan (2 if Precedent set is lasting).",
  ],
  [
    "ef-neu-003",
    "lio",
    "Add 3 LIO influence in Saudi Arabia, then add 2 SAE influence in Taiwan.",
    "Add 3 SAE influence in Iran, then LIO spends 1 point on actions.",
  ],
];

/** The line without its "(you)" and "(your rival)" marks. */
const plain = (text: string): string => text.replaceAll(" (you)", "").replaceAll(" (your rival)", "");

describe("answerLines: the nine cards that had a bare Yes and No", () => {
  it.each(ROWS)("%s shows its own two labels, filled in for %s", (card, side, yes, no) => {
    const lines = answerLines(card, side, firstDeckCardRules(card))!;
    expect({ yes: plain(lines.yes), no: plain(lines.no) }).toEqual({ yes, no });
  });

  it("marks who is you and who is your rival, so a No about the rival reads as one (#1156)", () => {
    expect(answerLines("e1-neu-004", "sae", firstDeckCardRules("e1-neu-004"))).toEqual({
      yes: "If LIO (your rival) says yes too, Escalation drops by 1. If not, the score moves 1 towards SAE (you), and LIO (your rival) spends 1 point placing influence.",
      no: "SAE (you) spends 1 point placing influence. If LIO (your rival) says yes, the score moves 1 towards LIO (your rival). If not, LIO (your rival) spends 1 point placing influence too.",
    });
  });

  it("says what a spend is worth now when a modifier in force changes it (playtest round 4)", () => {
    const more = { mod: { hook: "opsValue" as const, side: "sae" as const, add: 1 } };
    const less = { mod: { hook: "opsValue" as const, side: "both" as const, add: -1, min: 1 } };
    const yes = (card: string, modifiers: (typeof more | typeof less)[], together = false, side: Side = "sae") =>
      answerLines(card, side, firstDeckCardRules(card), { modifiers, together })!.yes;
    // Budapest Memorandum: a question that says 1 point must say when SAE would get 2.
    expect(yes("e1-lio-002", [more])).toBe("SAE spends 1 point (worth 2 now) on actions, then lower Escalation by 1.");
    expect(yes("e1-lio-002", [])).toBe("SAE spends 1 point on actions, then lower Escalation by 1.");
    expect(yes("e1-lio-002", [less])).toBe("SAE spends 1 point on actions, then lower Escalation by 1.");
    // Taiwan Strait Crisis: LIO answers, and the spend it hands SAE is certain, as only one side chooses.
    expect(yes("e1-sae-007", [less], false, "lio")).toContain("SAE spends 2 points (worth 1 now) on one action");
    // Both answer at once: only the player's own spends are certain. No card says "each side spends" in an answer since
    // Test Ban Treaty's new version (#1106), so the line is made up.
    const each = "Each side spends 2 points on one action.";
    const now = { modifiers: [more], together: true };
    expect(worthNow(each, "sae", now)).toBe("Each side spends 2 points (worth 3 now for SAE) on one action.");
    expect(worthNow(each, "lio", now)).toBe(each);
    // Its own two answers, asked together: the player's spend is worked out, the rival's is left as printed.
    const no = (side: Side) => answerLines("e3-neu-002", side, firstDeckCardRules("e3-neu-002"), now)!.no;
    expect(no("sae")).toContain("SAE (you) spends 3 points (worth 4 now) on one action");
    expect(no("lio")).not.toContain("worth");
  });

  // Chinese Anti-Satellite Test's debris costs both sides a point on each spend (#1106).
  it("says what Article 5 Invoked's and Smartphones' spends are worth under the debris", () => {
    const debris = { mod: { hook: "opsValue" as const, side: "both" as const, add: -1, min: 1 } };
    const now = { modifiers: [debris], together: false };
    const yes = (card: string) => answerLines(card, "sae", firstDeckCardRules(card), now)!.yes;
    expect(yes("e2-lio-002")).toBe(
      "Lower Escalation by 1, then SAE spends 1 point placing influence, then LIO spends 2 points (worth 1 now) on one action.",
    );
    // A spend of 1 is never worth less than 1.
    expect(yes("e2-lio-008")).not.toContain("worth");
  });

  it("says Libya Disarms', Cedar Revolution's and India-US Nuclear Deal's lines from their rules text", () => {
    const lines = (card: string) => answerLines(card, "sae", firstDeckCardRules(card))!;
    expect(lines("e2-lio-006")).toEqual({
      yes: "SAE's hand is shown to LIO.",
      no: "LIO spends 1 point placing influence.",
    });
    expect(lines("e2-lio-011").no).toBe("Lower Escalation by 1.");
    expect(lines("e2-lio-013").yes).toBe("Add 2 SAE influence in Pakistan.");
  });

  it("says Russia-Georgia War's and China Goes to Africa's lines from their rules text", () => {
    const lines = (card: string) => answerLines(card, "lio", firstDeckCardRules(card))!;
    expect(lines("e2-sae-014")).toEqual({
      yes: "Add 2 LIO influence in Georgia.",
      no: "Add 1 LIO influence in Poland.",
    });
    expect(lines("e2-sae-015")).toEqual({
      yes: "Add 2 LIO influence in Nigeria, then add 1 SAE influence in South Africa.",
      no: "LIO spends 1 point placing influence.",
    });
  });

  it("leaves a spend at the turn's end as printed, since the modifiers may change before it", () => {
    const now = { modifiers: [{ mod: { hook: "opsValue" as const, side: "sae" as const, add: 1 } }], together: false };
    const lines = answerLines("e1-sae-010", "lio", firstDeckCardRules("e1-sae-010"), now)!;
    expect(lines.no).toBe("At the end of this turn, SAE spends 2 points placing influence in East and South Asia.");
  });

  const more = { mod: { hook: "opsValue" as const, side: "both" as Side | "both", add: 1 } };
  const under = (card: string, side: Side, modifiers: (typeof more)[] = [more], together = false) =>
    answerLines(card, side, firstDeckCardRules(card), { modifiers, together })!;

  it("says what points for placing influence given at once are worth now", () => {
    // Kosovo's No names its spender once, at the start of the sentence.
    expect(under("e2-neu-007", "lio").no).toBe(
      "LIO (you) adds 1 influence in Serbia, then spends 1 point (worth 2 now) placing influence.",
    );
    const saes = { mod: { ...more.mod, side: "sae" as const } };
    expect(under("e2-neu-007", "lio", [saes]).no).not.toContain("worth");
    // Test Ban Treaty: both answer at once, so only the player's own spend is certain.
    expect(under("e1-neu-004", "lio", [more], true).no).toBe(
      "LIO (you) spends 1 point (worth 2 now) placing influence. If SAE (your rival) says yes, the score moves 1 towards SAE (your rival). If not, SAE (your rival) spends 1 point placing influence too.",
    );
    expect(under("e2-lio-015", "sae").yes).toContain("SAE spends 3 points (worth 4 now) placing influence in Georgia");
  });

  it("says no worth for points for placing influence given at the turn's end", () => {
    // Said before the spend, for the rest of the sentence; or after it.
    expect(under("e1-neu-008", "lio").yes).not.toContain("worth");
    // Ghost Stories' old Yes, with both spends after the turn's end is named; the card left the deck (#1106).
    const both =
      "SAE's hand is shown to LIO (you), then at the end of this turn, LIO (you) spends 1 point placing influence, then SAE (your rival) spends 1 point placing influence.";
    expect(worthNow(both, "lio", { modifiers: [more], together: false })).toBe(both);
    // Arab Spring's old No, with the turn's end named after the spend; the card now acts at once (#1106).
    const after =
      "If SAE (your rival) says yes, LIO (you) spends 1 point placing influence at the end of the turn. If not, nothing happens.";
    expect(worthNow(after, "lio", { modifiers: [more], together: false })).toBe(after);
    // The spend at once before it still says its worth.
    expect(under("e2-lio-004", "lio").yes).toBe(
      "Raise Escalation by 1 if LIO played this card, then LIO spends 3 points (worth 4 now) on one action, then at the end of this turn, SAE spends 1 point placing influence.",
    );
  });

  it("no answer changes a side's spends before that side's spend at once, so the worth said is what it gives", () => {
    for (const id of firstDeckQuestionCards) {
      for (const answering of SIDES) {
        const lines = answerLines(id, answering, firstDeckCardRules(id))!;
        for (const line of [lines.yes, lines.no])
          for (const side of ["LIO", "SAE"]) {
            const changed = line.search(new RegExp(`each spend by ${side}|each of its spends`, "i"));
            const after = changed < 0 ? "" : line.slice(changed).split("otherwise")[0]!;
            const atOnce = after.split(/at the end of this turn/i)[0]!;
            expect(atOnce, id).not.toMatch(new RegExp(`${side} spends \\d+ points?\\b`));
          }
      }
    }
  });

  it("every yes/no card in the first deck has two lines, so no bare Yes and No is left", () => {
    for (const id of firstDeckQuestionCards) {
      for (const side of SIDES) expect(answerLines(id, side, firstDeckCardRules(id)), `${id} ${side}`).toBeDefined();
    }
  });
});
