// #1106: the 16 Era 1 cards with a fixed change of influence, in the words the owner approved on 24 Dec 2026
// (docs/design/cards/overhaul-era-1.md). Their sentences pass the check the built cards must pass (fixedWords.ts), and
// each fails once any of its amounts, sides, countries or directions is wrong. A card's other steps are left out of its
// effect here.
import type { Side, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { fixedIn, wrongFixed } from "./test/fixedWords.ts";
import { nameOf } from "./test/spendWords.ts";

const add = (side: Side, country: string, amount: number): Step => ({ op: "addInfluence", side, country, amount });
const lose = (side: Side, country: string, amount: number): Step => ({ op: "removeInfluence", side, country, amount });
const asks = (who: Side | "both"): Step => ({ op: "choose", who, decision: { kind: "yesNo" }, bind: "v" }) as Step;
const played = (then: Step[], other: Step[]): Step => ({
  op: "if",
  cond: { op: "playedBy", side: "lio" },
  then,
  else: other,
});

const APPROVED: readonly (readonly [string, Step[], string])[] = [
  [
    "Budapest Memorandum 1994",
    [add("lio", "ukraine", 2), add("lio", "kazakhstan", 1), lose("lio", "ukraine", 1)],
    "LIO adds 2 influence in Ukraine and 1 in Kazakhstan. Then SAE chooses whether to honour the assurances. Yes: SAE gets 1 point to use, and Escalation drops by 1. No: LIO loses 1 influence in Ukraine. Lasting: Hollow assurance.",
  ],
  [
    "NATO Enlargement 1999",
    [add("lio", "poland", 2), add("sae", "belarus", 2)],
    "LIO adds 2 influence in Poland and gets 2 points to use on one action. Then SAE chooses whether to protest. Yes: SAE adds 2 influence in Belarus. No: SAE gets 1 point to use.",
  ],
  [
    "Desert Storm Coalition 1991",
    [add("lio", "saudi-arabia", 2), add("lio", "iraq", 1)],
    "LIO adds 2 influence in Saudi Arabia and 1 in Iraq. Escalation rises by 1. When LIO plays this: SAE gets 1 point fewer each time it spends points this turn (never below 1). The card leaves the game after its event.",
  ],
  [
    "Oslo Accords 1993",
    [add("lio", "israel", 1), add("sae", "lebanon", 1)],
    "LIO adds 1 influence in Israel. Then SAE chooses whether to back the spoilers. Yes: SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO. No: Escalation drops by 1.",
  ],
  [
    "End of the Soviet Union 1991",
    [add("lio", "ukraine", 2), add("lio", "estonia", 1), add("lio", "georgia", 1), add("sae", "kazakhstan", 2)],
    "The score moves 2 towards LIO (1 when SAE plays this). LIO adds 2 influence in Ukraine, and 1 each in Estonia and Georgia. SAE chooses whether to rebuild. Yes: SAE adds 2 in Kazakhstan. No: SAE gets 1 point to use. The card leaves the game after its event.",
  ],
  [
    "Kosovo War 1999",
    [lose("sae", "serbia", 2), add("lio", "serbia", 3), add("sae", "serbia", 1)],
    "SAE loses 2 influence in Serbia (or all it has), and LIO adds 3 there. Then SAE chooses whether to race for the airport. Yes: SAE adds 1 influence in Serbia. No: SAE gets 1 point to use. Either way, Lasting: Kosovo War.",
  ],
  [
    "Cuba's Special Period 1993",
    [add("lio", "cuba", 1), lose("sae", "cuba", 1), add("lio", "cuba", 1)],
    "LIO adds 1 influence in Cuba. Then SAE chooses whether to keep Havana afloat. Yes: SAE gets 1 point fewer each time it spends points this turn (never below 1). No: SAE loses 1 influence in Cuba, and LIO adds 1 more.",
  ],
  [
    "Battle of Mogadishu 1993",
    [add("sae", "somalia", 1)],
    "SAE adds 1 influence in Somalia. LIO gets 1 point fewer each time it spends points this turn (never below 1). Lasting: Intervention fatigue.",
  ],
  [
    "Second Chechen War 1999",
    [add("sae", "georgia", 1), add("sae", "azerbaijan", 1)],
    "SAE adds 1 influence each in Georgia and Azerbaijan. Then SAE gets 2 points to use on one action in Eastern Europe and Central Asia (1 when LIO plays this). Escalation rises by 1. Lasting: Second Chechen War.",
  ],
  [
    "Taiwan Strait Crisis 1996",
    [lose("lio", "taiwan", 1), add("sae", "taiwan", 2)],
    "Escalation rises by 1. Then LIO chooses whether to send the carriers. Yes: SAE gets 3 points to use on one action. No: LIO loses 1 influence in Taiwan, and SAE adds 2 there.",
  ],
  [
    "Korean Nuclear Crisis 1994",
    [add("sae", "north-korea", 1), add("sae", "north-korea", 1), lose("lio", "japan", 1), add("sae", "south-korea", 1)],
    "SAE adds 1 influence in North Korea. Then LIO chooses whether to make a deal. Yes: SAE adds 1 more there, and Escalation drops by 1. No: LIO loses 1 influence in Japan, SAE adds 1 in South Korea, and Escalation rises by 1. Lasting: Korean Crisis.",
  ],
  [
    "Rwandan Genocide 1994",
    [asks("both"), add("lio", "rwanda", 1), add("sae", "rwanda", 1)],
    "Both sides secretly choose whether to send help. Help: that side adds 1 influence in Rwanda, then gets 1 point fewer each time it spends points this turn (never below 1). If Intervention fatigue is lasting, LIO gets 2 points fewer each time instead.",
  ],
  [
    "Asian Financial Crisis 1997",
    [asks("both"), add("lio", "south-korea", 3), add("sae", "south-korea", 3)],
    "Both sides secretly choose whether to bail out South Korea. Bail out: that side adds 3 influence there. Refuse: that side gets 2 points to use on one action.",
  ],
  [
    "Srebrenica and Dayton 1995",
    [played([add("lio", "serbia", 1)], [add("sae", "serbia", 1)])],
    "Each side gets 1 point fewer each time it spends points this turn (never below 1). Then the side that plays this brokers the peace: it adds 1 influence in Serbia, and Escalation drops by 1.",
  ],
  [
    "South Africa Votes 1994",
    [asks("both"), add("lio", "south-africa", 3), add("sae", "south-africa", 3)],
    "Both sides secretly choose whether to court the new government. Then draw from the playing side's deck. Court: on 4 or more, that side adds 3 influence in South Africa. Hold back: that side gets 2 points for placing influence.",
  ],
  [
    "Embassy Bombings 1998",
    [add("lio", "afghanistan", 1), add("sae", "afghanistan", 1)],
    "Each side adds 1 influence in Afghanistan. Escalation rises by 1. Lasting: Embassy Bombings.",
  ],
];

/** The player text's faults only: these cards' rules texts are written when they are built. */
const wrong = (effect: Step[], playerText: string): string[] =>
  wrongFixed({ id: "t", effect, text: { rules: "", playerText } }).filter((fault) => fault.startsWith("player"));

/** `text` with one match of `pattern` changed by `to`: one text for each match. */
const each = (text: string, pattern: RegExp, to: (match: string) => string): string[] =>
  [...text.matchAll(pattern)].map((m) => text.slice(0, m.index) + to(m[0]) + text.slice(m.index + m[0].length));

const VERB = "(?= (?:adds|loses) )";

describe("the approved Era 1 sentences about fixed influence", () => {
  it.each(APPROVED)("%s passes, with 'gains' for 'adds' too", (_, effect, text) => {
    expect(wrong(effect, text)).toEqual([]);
    expect(wrong(effect, text.replaceAll(/\badds\b/g, "gains"))).toEqual([]);
  });

  it.each(APPROVED)("%s fails with any one amount, side, country or direction wrong", (_, effect, text) => {
    const amounts = each(text, /\b\d+(?= (?:influence|more|there|each in|in [A-Z]))/g, (n) => String(Number(n) + 1));
    const sides = each(text, new RegExp(`\\b(?:LIO|SAE)${VERB}`, "g"), (side) => (side === "LIO" ? "SAE" : "LIO"));
    const roles = each(text, new RegExp(`\\b(?:[Ee]ach side|that side|it)${VERB}`, "g"), () => "LIO");
    const names = [...new Set(fixedIn(effect).map((step) => nameOf(step.country)))];
    const countries = each(text, new RegExp(names.join("|"), "g"), () => "Vietnam");
    const directions = each(text, /\b(?:adds|loses)\b/g, (verb) => (verb === "adds" ? "loses" : "adds"));
    expect(amounts.length).toBeGreaterThan(0);
    expect(sides.length + roles.length).toBeGreaterThan(0);
    expect(countries.length).toBeGreaterThan(0);
    for (const changed of [...amounts, ...sides, ...roles, ...countries, ...directions]) {
      expect(wrong(effect, changed), changed).not.toEqual([]);
    }
  });

  it.each(APPROVED)("%s fails with any one change left out of the effect", (_, effect, text) => {
    effect.forEach((step, i) => {
      if (step.op !== "addInfluence" && step.op !== "removeInfluence") return;
      expect(wrong(effect.toSpliced(i, 1), text)).toEqual(["player: false"]);
    });
  });
});

describe("a short form that doesn't say for certain what changes fails", () => {
  const lio = (country: string, amount = 1) => add("lio", country, amount);
  it.each<[string, Step[], string]>([
    [
      "one amount for two countries without 'each'",
      [lio("estonia"), lio("georgia")],
      "LIO adds 1 influence in Estonia and Georgia.",
    ],
    ["'each' with one country", [lio("estonia")], "LIO adds 1 influence each in Estonia."],
    ["'there' with no country named", [lio("estonia")], "LIO adds 1 influence there."],
    [
      "'there' after two countries",
      [lio("estonia"), lio("georgia"), lio("georgia")],
      "LIO adds 1 influence each in Estonia and Georgia. LIO adds 1 there.",
    ],
    [
      "'there' after a region",
      [lio("poland"), lio("poland")],
      "LIO adds 1 influence in Poland. SAE gets 1 point to use in Europe. LIO adds 1 more there.",
    ],
    ["no country at all", [lio("poland"), lio("poland")], "LIO adds 1 influence in Poland. LIO adds 1 influence."],
    ["an amount of nothing named yet", [lio("poland")], "LIO adds 1 in Poland."],
    ["all a side has, for influence added", [lio("poland")], "LIO adds 1 influence in Poland (or all it has)."],
    ["'that side' on a card that doesn't ask both", [lio("poland")], "That side adds 1 influence in Poland."],
    [
      "the side that plays it, on a card that doesn't check",
      [lio("poland")],
      "The side that plays this adds 1 influence in Poland.",
    ],
    ["'it' with no side named", [lio("poland")], "It adds 1 influence in Poland."],
    [
      "a role that only one side's answer meets",
      [asks("both"), lio("poland")],
      "That side adds 1 influence in Poland.",
    ],
    ["another verb", [lio("poland")], "LIO places 1 influence in Poland."],
  ])("%s", (_, effect, text) => {
    expect(wrong(effect, text)).toContain("player: false");
  });

  it("'it' is the side its sentence named last", () => {
    const text = "LIO sees SAE's hand. When SAE chooses, it loses 1 influence in Poland.";
    expect(wrong([lose("sae", "poland", 1)], text)).toEqual([]);
    expect(wrong([lose("lio", "poland", 1)], text)).toEqual(["player: missing", "player: false"]);
  });
});
