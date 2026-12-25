// #1106, plan step 3d: a card that moves the score track says it, the side and the number of steps, in its rules text and
// its player text (test/scoreWords.ts), and no text claims a move the effect lacks. Every card of the game is checked;
// the sentences of the five Era 1 cards the owner approved on 24 Dec 2026, on made-up effects, also
// prove the check itself. A card's other steps are left out of those effects here.
import type { Side, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { wrongScore } from "./test/scoreWords.ts";

const score = (towards: Side, by: 1 | 2 = 1): Step => ({ op: "moveScore", towards, by });
/** The `if` on `side`'s answer, or on the one side's that chooses. */
const ifYes = (then: Step[], other: Step[] = [], side?: Side): Step => ({
  op: "if",
  cond: { op: "yes", var: "v", ...(side === undefined ? {} : { side }) },
  then,
  else: other,
});
const byPlayer: Step = {
  op: "if",
  cond: { op: "playedBy", side: "lio" },
  then: [score("lio", 2)],
  else: [score("lio")],
};
/** Both sides answer, and the score moves towards the only one that says yes. */
const onlyOne = ifYes([ifYes([], [score("lio")], "sae")], [ifYes([score("sae")], [], "sae")], "lio");

const wrong = (effect: Step[], rules: string, playerText: string): string[] =>
  wrongScore({ id: "t", effect, text: { rules, playerText } });
const player = (effect: Step[], text: string): string[] =>
  wrong(effect, "", text).filter((fault) => fault.startsWith("player"));

const APPROVED: readonly (readonly [string, Step[], string])[] = [
  [
    "Oslo Accords 1993",
    [ifYes([score("lio")])],
    "LIO adds 1 influence in Israel. Then SAE chooses whether to back the spoilers. Yes: SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO. No: Escalation drops by 1.",
  ],
  [
    "End of the Soviet Union 1991",
    [byPlayer],
    "The score moves 2 towards LIO (1 when SAE plays this). LIO adds 2 influence in Ukraine, and 1 each in Estonia and Georgia. SAE chooses whether to rebuild. Yes: SAE adds 2 in Kazakhstan. No: SAE gets 1 point to use. The card leaves the game after its event.",
  ],
  [
    "Handover of Hong Kong 1997",
    [score("sae")],
    "The score moves 1 towards SAE. SAE gets 3 points to use on one action (2 when LIO plays this). Lasting: One country, two systems. The card leaves the game after its event.",
  ],
  [
    "Hainan Island Incident 2001",
    [ifYes([score("sae")])],
    "LIO chooses whether to say sorry. Yes: the score moves 1 towards SAE. No: at the end of the turn, SAE gets 2 points for placing influence in East and South Asia.",
  ],
  [
    "Test Ban Treaty 1996",
    [onlyOne],
    "Both sides secretly choose whether to ratify. Refuse: that side gets 1 point for placing influence. Only one ratifies: the score moves 1 towards it. Both ratify: Escalation drops by 1 instead.",
  ],
];

/**
 * Words in one card's approved player text (#1106) that stand for the form the check reads: each is read as that form,
 * on that card only, and the card must still say it.
 */
const READ_AS: Readonly<Record<string, readonly [said: string, read: string]>> = {
  "e2-sae-001": ["the score moves 2 to SAE", "the score moves 2 towards SAE"],
  "e3-neu-002": ["the score also moves", "the score moves"],
};

/**
 * One card's approved sentence that says its moves under words of its own, which the check can't tie to a branch: Natanz
 * Revealed's "Both do:", and AI Compute Race's "if LIO published ... if not, it moves" (#1106). It comes with the moves
 * it says, and the card's own tests play each branch.
 */
const OWN_WORDS: Readonly<Record<string, { said: string; moves: readonly Step[] }>> = {
  "e2-neu-006": { said: "Both do: the score moves 1 towards LIO.", moves: [score("lio")] },
  "e3-neu-007": {
    said: "Copy: if LIO published, the score moves 1 towards SAE and SAE gets 1 point to use; if not, it moves 1 towards LIO.",
    moves: [score("sae"), score("lio")],
  },
};

/** Every move of the score anywhere in `value` (a card's effect). */
const movesIn = (value: unknown): unknown[] => {
  if (value === null || typeof value !== "object") return [];
  if ((value as { op?: unknown }).op === "moveScore") return [value];
  return Object.values(value).flatMap(movesIn);
};

describe("the words of a move of the score", () => {
  it("every card of the game says each move its effect makes, and no other", () => {
    for (const c of FIRST_DECK_CARDS) {
      const own = OWN_WORDS[c.id];
      const [said, read] = own === undefined ? (READ_AS[c.id] ?? ["", ""]) : [own.said, ""];
      const found = wrongScore({ ...c, text: { ...c.text, playerText: c.text.playerText?.replace(said, read) } });
      // Without its own approved sentence, only that sentence's move is missing: no other claim passes.
      expect(own === undefined ? found : found.filter((wrong) => wrong !== "player: missing"), c.id).toEqual([]);
    }
  });

  it("the cards that say a move under words of their own say them whole, and make just that move", () => {
    for (const [id, { said, moves }] of Object.entries(OWN_WORDS)) {
      const card = FIRST_DECK_CARDS.find((c) => c.id === id)!;
      expect(card.text.playerText, id).toContain(said);
      expect(movesIn(card.effect), id).toEqual(moves);
    }
  });

  it("reads one card's approved words in another form only where the card says them", () => {
    for (const [id, [said]] of Object.entries(READ_AS)) {
      expect(FIRST_DECK_CARDS.find((c) => c.id === id)?.text.playerText, id).toContain(said);
    }
  });

  it("reads as the templates in deck-plan.md say, and fails the wrong side or number, or a text without it", () => {
    const effect = [score("lio", 2), score("sae")];
    const rules = "Move the score track 2 steps towards LIO. Move the score track 1 step towards SAE.";
    const text = "The score moves 2 towards LIO, and the score moves 1 towards SAE.";
    expect(wrong(effect, rules, text)).toEqual([]);
    expect(wrong(effect, "", "")).toEqual(["rules: missing", "rules: missing", "player: missing", "player: missing"]);
    const all = ["rules: missing", "rules: false", "player: missing", "player: false"];
    expect(wrong(effect, rules.replace("2 steps", "1 step"), text.replace("2", "1"))).toEqual(all);
    expect(wrong(effect, rules.replace("SAE", "LIO"), text.replace("SAE", "LIO"))).toEqual(all);
    expect(wrong([], rules, text)).toEqual(["rules: false", "player: false"]);
    expect(wrong([score("lio", 2)], rules, text)).toEqual(["rules: false", "player: false"]);
  });

  it.each(APPROVED)("%s passes as approved, and fails with a wrong number or side", (_, effect, text) => {
    expect(player(effect, text)).toEqual([]);
    const at = text.search(/[Tt]he score moves/);
    const [before, after] = [text.slice(0, at), text.slice(at)];
    const sides = ["LIO", "SAE", "its rival"].filter((side) => !after.includes(`towards ${side}`));
    const changed = [
      after.replace("moves 1", "moves 3").replace("moves 2", "moves 1"),
      after.replace("score moves", "score track moves"),
      ...sides.map((side) => after.replace(/towards (?:LIO|SAE|it)/, `towards ${side}`)),
    ];
    for (const end of changed) expect(player(effect, before + end), end).not.toEqual([]);
    expect(player([], text)).toEqual(["player: false"]);
  });

  it("a move under 'Yes' fails when the text puts it under 'No'", () => {
    const text = "SAE chooses whether to help. Yes: Escalation drops by 1. No: the score moves 1 towards LIO.";
    expect(player([ifYes([], [score("lio")])], text)).toEqual([]);
    expect(player([ifYes([score("lio")])], text)).toEqual(["player: missing", "player: false"]);
  });

  it("two amounts by who played the card: in one phrase or two, never with the wrong amount or the wrong player", () => {
    const one = "The score moves 2 towards LIO (1 when SAE plays this).";
    const two =
      "When LIO plays this: the score moves 2 towards LIO. When SAE plays this: the score moves 1 towards LIO.";
    expect(player([byPlayer], two)).toEqual([]);
    expect(player([byPlayer], "The score moves 1 towards LIO (2 when LIO plays this).")).toEqual([]);
    const fails = [
      one.replace("SAE", "LIO"),
      one.replace("(1 ", "(2 "),
      one.replace(" (1 when SAE plays this)", ""),
      two.replace("moves 2", "moves X").replace("moves 1", "moves 2").replace("moves X", "moves 1"),
    ];
    for (const text of fails) expect(player([byPlayer], text), text).not.toEqual([]);
    expect(player([score("lio", 2)], one)).toEqual(["player: missing", "player: false"]);
  });

  it("'it' only where the move is each side's own, by the same answer", () => {
    const text = "Only one ratifies: the score moves 1 towards it.";
    expect(player([score("lio"), score("sae")], text)).toContain("player: false");
    expect(player([ifYes([score("lio")], [], "lio")], text)).toContain("player: false");
    const toRival = ifYes([ifYes([], [score("sae")], "sae")], [ifYes([score("lio")], [], "sae")], "lio");
    expect(player([toRival], text)).toContain("player: false");
    expect(player([score("lio")], "The score moves 1 towards it.")).toContain("player: false");
  });
});
