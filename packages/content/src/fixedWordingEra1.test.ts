// #1106: the 16 Era 1 cards with a fixed change of influence, in the words the owner approved on 24 Dec 2026
// (docs/design/cards/overhaul-era-1.md). Their sentences pass the check the built cards must pass (fixedWords.ts), and
// each fails once any of its amounts, sides, roles, countries, directions or answers is wrong. Steps that change no
// influence are left out of the effects here.
import type { Side, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { placedIn } from "./test/branches.ts";
import { isFixed, wrongFixed } from "./test/fixedWords.ts";
import { nameOf } from "./test/spendWords.ts";

const add = (side: Side, country: string, amount: number): Step => ({ op: "addInfluence", side, country, amount });
const lose = (side: Side, country: string, amount: number): Step => ({ op: "removeInfluence", side, country, amount });
/** `who` answers yes or no, then `yes` or `no`. */
const asks = (who: Side, yes: Step[], no: Step[] = []): Step[] => [
  { op: "choose", who, decision: { kind: "yesNo" }, bind: "v" },
  { op: "if", cond: { op: "yes", var: "v" }, then: yes, else: no },
];
/** Both sides answer; `yes` says what each side that says yes does. */
const asksBoth = (yes: (side: Side) => Step[]): Step[] => [
  { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "v" },
  ...(["lio", "sae"] as const).map((side): Step => ({
    op: "if",
    cond: { op: "yes", var: "v", side },
    then: yes(side),
    else: [],
  })),
];
const played = (byLio: Step[], bySae: Step[]): Step => ({
  op: "if",
  cond: { op: "playedBy", side: "lio" },
  then: byLio,
  else: bySae,
});

const RWANDA = asksBoth((side) => [add(side, "rwanda", 1)]);
const CUBA = asks("sae", [add("lio", "cuba", 1)]);
const BROKER = [played([add("lio", "serbia", 1)], [add("sae", "serbia", 1)])];

const APPROVED: readonly (readonly [string, Step[], string])[] = [
  [
    "Budapest Memorandum 1994",
    [add("lio", "ukraine", 2), add("lio", "kazakhstan", 1), ...asks("sae", [], [lose("lio", "ukraine", 1)])],
    "LIO adds 2 influence in Ukraine and 1 in Kazakhstan. Then SAE chooses whether to honour the assurances. Yes: SAE gets 1 point to use, and Escalation drops by 1. No: LIO loses 1 influence in Ukraine, and Lasting: Hollow assurance.",
  ],
  [
    "NATO Enlargement 1999",
    [add("lio", "poland", 2), ...asks("sae", [add("sae", "belarus", 2)])],
    "LIO adds 2 influence in Poland and gets 2 points to use on one action. Then SAE chooses whether to protest. Yes: SAE adds 2 influence in Belarus. No: SAE gets 1 point to use.",
  ],
  [
    "Desert Storm Coalition 1991",
    [add("lio", "saudi-arabia", 2), add("lio", "iraq", 1)],
    "LIO adds 2 influence in Saudi Arabia and 1 in Iraq. Escalation rises by 1. When LIO plays this: SAE gets 1 point fewer each time it spends points this turn (never below 1). The card leaves the game after its event.",
  ],
  [
    "Oslo Accords 1993",
    [add("lio", "israel", 1), ...asks("sae", [add("sae", "lebanon", 1)])],
    "LIO adds 1 influence in Israel. Then SAE chooses whether to back the spoilers. Yes: SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO. No: Escalation drops by 1.",
  ],
  [
    "End of the Soviet Union 1991",
    [
      add("lio", "ukraine", 2),
      add("lio", "estonia", 1),
      add("lio", "georgia", 1),
      ...asks("sae", [add("sae", "kazakhstan", 2)]),
    ],
    "The score moves 2 towards LIO (1 when SAE plays this). LIO adds 2 influence in Ukraine, and 1 each in Estonia and Georgia. SAE chooses whether to rebuild. Yes: SAE adds 2 in Kazakhstan. No: SAE gets 1 point to use. The card leaves the game after its event.",
  ],
  [
    "Kosovo War 1999",
    [lose("sae", "serbia", 2), add("lio", "serbia", 3), ...asks("sae", [add("sae", "serbia", 2)])],
    "SAE loses 2 influence in Serbia (or all it has), and LIO adds 3 there and gets 1 point to use. Then SAE chooses whether to race for the airport. Yes: SAE adds 2 influence in Serbia. No: SAE gets 1 point to use. Either way, Lasting: Kosovo War.",
  ],
  [
    "Cuba's Special Period 1993",
    [add("lio", "cuba", 1), ...asks("sae", [], [lose("sae", "cuba", 1), add("lio", "cuba", 1)])],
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
    asks("lio", [], [lose("lio", "taiwan", 1), add("sae", "taiwan", 3)]),
    "Escalation rises by 1. Then LIO chooses whether to send the carriers. Yes: SAE gets 2 points to use on one action. No: LIO loses 1 influence in Taiwan, and SAE adds 3 there.",
  ],
  [
    "Korean Nuclear Crisis 1994",
    [
      add("sae", "north-korea", 1),
      ...asks("lio", [add("sae", "north-korea", 1)], [lose("lio", "japan", 1), add("sae", "south-korea", 1)]),
    ],
    "SAE adds 1 influence in North Korea. Then LIO chooses whether to make a deal. Yes: SAE adds 1 more there, and Escalation drops by 1. No: LIO loses 1 influence in Japan, SAE adds 1 in South Korea, Escalation rises by 1, and Lasting: Korean Crisis.",
  ],
  [
    "Rwandan Genocide 1994",
    RWANDA,
    "Both sides secretly choose whether to send help. Help: that side adds 1 influence in Rwanda, then gets 1 point fewer each time it spends points this turn (never below 1). If Intervention fatigue is lasting and LIO helps, LIO gets 2 points fewer each time instead.",
  ],
  [
    "Asian Financial Crisis 1997",
    asksBoth((side) => [add(side, "south-korea", 3)]),
    "Both sides secretly choose whether to bail out South Korea. Bail out: that side adds 3 influence there. Refuse: that side gets 1 point to use.",
  ],
  [
    "Srebrenica and Dayton 1995",
    BROKER,
    "Each side gets 1 point fewer each time it spends points this turn (never below 1). Then the side that plays this brokers the peace: it adds 1 influence in Serbia, and Escalation drops by 1.",
  ],
  [
    "South Africa Votes 1994",
    asksBoth((side) => [
      { op: "if", cond: { op: "atLeast", var: "d", value: 3 }, then: [add(side, "south-africa", 3)] },
    ]),
    "Both sides secretly choose whether to court the new government. Then draw from the playing side's deck. Court: on 3 or more, that side adds 3 influence in South Africa. Hold back: that side gets 1 point to use.",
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

/** `effect` without its fixed change number `n`, wherever it stands. */
const without = (effect: Step[], n: number): Step[] => {
  let at = 0;
  const strip = (steps: readonly Step[]): Step[] =>
    steps
      .filter((step) => !isFixed(step) || at++ !== n)
      .map((step) => (step.op === "if" ? { ...step, then: strip(step.then), else: strip(step.else ?? []) } : step));
  return strip(effect);
};

const VERB = "(?= (?:adds|loses) )";
const ROLES = ["LIO", "SAE", "each side", "that side", "its rival", "the side that plays this"];

describe("the approved Era 1 sentences about fixed influence", () => {
  it.each(APPROVED)("%s passes, with 'gains' for 'adds' too", (_, effect, text) => {
    expect(wrong(effect, text)).toEqual([]);
    expect(wrong(effect, text.replaceAll(/\badds\b/g, "gains"))).toEqual([]);
  });

  it.each(APPROVED)("%s fails with any one amount, side, role, country or direction wrong", (_, effect, text) => {
    const amounts = each(text, /\b\d+(?= (?:influence|more|there|each in|in [A-Z]))/g, (n) => String(Number(n) + 1));
    const subjects = ROLES.flatMap((role) =>
      each(text, new RegExp(`\\b(?:LIO|SAE|[Ee]ach side|that side|it)${VERB}`, "g"), (was) =>
        was.toLowerCase() === role.toLowerCase() || (was === "it" && role === "the side that plays this") ? "" : role,
      ),
    ).filter((changed) => !/[:.,] {2}|^ /.test(changed));
    const names = [...new Set(placedIn(effect, isFixed).map(({ step }) => nameOf(step.country)))];
    const countries = each(text, new RegExp(names.join("|"), "g"), () => "Vietnam");
    const directions = each(text, /\b(?:adds|loses)\b/g, (verb) => (verb === "adds" ? "loses" : "adds"));
    expect(amounts.length).toBeGreaterThan(0);
    expect(subjects.length).toBeGreaterThanOrEqual(ROLES.length - 1);
    expect(countries.length).toBeGreaterThan(0);
    for (const changed of [...amounts, ...subjects, ...countries, ...directions]) {
      expect(wrong(effect, changed), changed).not.toEqual([]);
    }
  });

  it.each(APPROVED)("%s fails with any one change left out of the effect", (_, effect, text) => {
    const changes = placedIn(effect, isFixed);
    for (const [n] of changes.entries()) {
      expect(placedIn(without(effect, n), isFixed)).toHaveLength(changes.length - 1);
      expect(wrong(without(effect, n), text)).toContain("player: false");
    }
  });

  it("the three that name both answers of both sides fail with the two swapped", () => {
    const LABELS: [string, string][] = [
      ["Help: ", "Refuse: "],
      ["Bail out: ", "Refuse: "],
      ["Court: ", "Hold back: "],
    ];
    const swapped = APPROVED.flatMap(([, effect, text]) =>
      LABELS.filter(([yes]) => text.includes(yes)).map(([yes, no]) => [effect, text.replace(yes, no)] as const),
    );
    expect(swapped).toHaveLength(3);
    for (const [effect, text] of swapped) expect(wrong(effect, text), text).toContain("player: false");
  });

  it("each of them that says a change under 'Yes' or 'No' fails with the two answers swapped", () => {
    const swap = (text: string) => text.replace("Yes: ", "XX").replace("No: ", "Yes: ").replace("XX", "No: ");
    const answered = APPROVED.filter(([, , text]) => text.includes("Yes: "));
    expect(answered).toHaveLength(8);
    for (const [name, effect, text] of answered) expect(wrong(effect, swap(text)), name).toContain("player: false");
  });
});

describe("a role in a player text means the branch each side's change is in", () => {
  const broker = "Then the side that plays this brokers the peace: it adds 1 influence in Serbia.";
  const help = "Help: that side adds 1 influence in Rwanda.";
  const both = [add("lio", "serbia", 1), add("sae", "serbia", 1)];
  it.each<[string, Step[], string]>([
    ["'each side' when only the one that plays the card adds", BROKER, "Each side adds 1 influence in Serbia."],
    ["the side that plays it, when the rival adds", [played([both[1]!], [both[0]!])], broker],
    ["the side that plays it, when both add", [...both, played([], [])], broker],
    [
      "both sides by name, when only the one that plays it adds",
      BROKER,
      "LIO adds 1 influence in Serbia. SAE adds 1 influence in Serbia.",
    ],
    ["'each side' when only the ones that help add", RWANDA, "Help: each side adds 1 influence in Rwanda."],
    ["'its rival' when the helper adds", RWANDA, "Help: its rival adds 1 influence in Rwanda."],
    [
      "'that side' when both add whatever they answer",
      [...asksBoth(() => []), ...both],
      "Help: that side adds 1 influence in Serbia.",
    ],
    [
      "'that side' when the rival of the helper adds",
      asksBoth((side) => [add(side === "lio" ? "sae" : "lio", "rwanda", 1)]),
      help,
    ],
    ["'the side that refused' when the helper adds", RWANDA, "The side that refused adds 1 influence in Rwanda."],
    [
      "both sides by name, when only the ones that help add",
      RWANDA,
      "LIO adds 1 influence in Rwanda. SAE adds 1 influence in Rwanda.",
    ],
    ["a change one answer brings, said of both", CUBA, "SAE chooses. Either way, LIO adds 1 influence in Cuba."],
    ["a change one answer brings, said of none", CUBA, "SAE chooses. LIO adds 1 influence in Cuba. Yes: nothing."],
    ["a role only one side's branch meets", RWANDA.slice(0, 2), help],
  ])("%s fails", (_, effect, text) => {
    expect(wrong(effect, text)).toContain("player: false");
  });

  it("a change for one side's play says so, and 'its rival' is the other side in each branch", () => {
    const when =
      "When LIO plays this: LIO adds 1 influence in Serbia. When SAE plays this: SAE adds 1 influence in Serbia.";
    expect(wrong(BROKER, when)).toEqual([]);
    const crossed = when.replace("LIO plays", "XX plays").replace("SAE plays", "LIO plays").replace("XX", "SAE");
    expect(wrong(BROKER, crossed)).toContain("player: false");
    const rival = asksBoth((side) => [add(side === "lio" ? "sae" : "lio", "rwanda", 1)]);
    expect(wrong(rival, "Help: its rival adds 1 influence in Rwanda.")).toEqual([]);
  });
});

describe("words that don't say for certain what changes fail", () => {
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
    [
      "an amount after another step's 'placing influence'",
      [lio("poland")],
      "SAE gets 2 points for placing influence. LIO adds 1 in Poland.",
    ],
    ["all a side has, for influence added", [lio("poland")], "LIO adds 1 influence in Poland (or all it has)."],
    ["'it' with no side named", [lio("poland")], "It adds 1 influence in Poland."],
    ["one of two sides", [lio("poland")], "SAE or LIO adds 1 influence in Poland."],
    ["another verb", [lio("poland")], "LIO places 1 influence in Poland."],
    ["a further amount in a region", [lio("ukraine", 2)], "LIO adds 2 influence in Ukraine and 1 in Europe."],
    ["a further country without an amount", [lio("estonia")], "LIO adds 1 influence in Estonia and in Georgia."],
    ["a further amount 'to' a country", [lio("ukraine", 2)], "LIO adds 2 influence in Ukraine and 1 to Kazakhstan."],
    ["a claim in other words", [], "SAE's influence in Ukraine drops by 1."],
    ["a number in words", [], "LIO gets two influence in Poland."],
  ])("%s", (_, effect, text) => {
    expect(wrong(effect, text)).toContain("player: false");
  });

  it("'it' is the side its sentence named last", () => {
    const text = "LIO sees SAE's hand. When SAE chooses, it loses 1 influence in Poland.";
    expect(wrong([lose("sae", "poland", 1)], text)).toEqual([]);
    expect(wrong([lose("lio", "poland", 1)], text)).toEqual(["player: missing", "player: false"]);
  });
});
