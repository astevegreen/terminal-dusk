// #917: whom a card's short player text names: who chooses, and which sides get its points. The other checks are in
// playerText.test.ts and playerTextPoints.test.ts.
import { describe, expect, it } from "vitest";
import { DONE, SIDE, stepsOf, text, withoutSwings } from "./test/playerTextCards.ts";

describe("the sides in the cards' player text (#917)", () => {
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
});
