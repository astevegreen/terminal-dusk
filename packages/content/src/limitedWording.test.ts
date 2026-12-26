// #1106, plan step 3b: a card whose points have a limit says it, whole, in its rules text and its player text, in one
// form (spendWords.ts), and no spend claims a limit it lacks. Every card of the game is checked, and test cards
// prove the check itself.
import type { Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { ERA_EVENTS } from "./eraEvents.ts";
import { FIRST_DECK_CARDS } from "./firstDeckRules.ts";
import { wrongPhrases } from "./test/phrases.ts";
import {
  limitWords,
  POINTS_SAID,
  spendPatterns,
  spendsIn,
  swapPatterns,
  swapsIn,
  SWING_ONLY,
} from "./test/spendWords.ts";

type Texts = { id: string; effect: unknown; text: { rules: string; playerText?: string | undefined } };

/** Words only a limit uses: a place after what the points are for, one influence each, or the flat cost. */
const LIMITED =
  /\bpoints? (?:to use(?: on one action)?|(?:for )?placing influence|on one action|on actions) in\b|at most 1 in each country|at no added cost/;

/** What is wrong with how `card` says its spends' limits: "rules: missing", "player: false" and so on (phrases.ts). */
function wrongLimits(card: Texts): string[] {
  const asksBoth = JSON.stringify(card.effect).includes('"who":"both"');
  const limited = spendsIn(card.effect).filter(({ step }) => limitWords(step) !== "");
  const swaps = swapsIn(card.effect).filter(({ own }) => limitWords(own.step) !== "");
  return (["rules", "player"] as const).flatMap((kind) => {
    const text = (kind === "rules" ? card.text.rules : card.text.playerText) ?? "";
    // A swap said in one phrase meets both its spends' needs; said in two, each spend needs its own.
    const inOne = swaps.filter((swap) => swapPatterns(swap, asksBoth)[kind].test(text));
    const met = new Set(inOne.flatMap(({ own, other }) => [own.step, other.step]));
    const needed = [
      ...inOne.map((swap) => swapPatterns(swap, asksBoth)[kind]),
      ...limited.filter(({ step }) => !met.has(step)).map((spend) => spendPatterns(spend, asksBoth)[kind]),
    ];
    return wrongPhrases(text, needed, LIMITED).map((wrong) => `${kind}: ${wrong}`);
  });
}

/**
 * Each event's limit in the owner's approved words, which list the places with "and" and end "only", not in the cards'
 * form. Every spend of the event has exactly this limit.
 */
const EVENT_LIMITS: Readonly<Record<string, { said: string; limit: object }>> = {
  "e2-neu-002": {
    said: "for placing influence in Afghanistan, Pakistan, Iraq and Saudi Arabia only.",
    limit: { in: { countries: ["afghanistan", "pakistan", "iraq", "saudi-arabia"] }, placeOnly: true },
  },
};

/**
 * Each card whose approved player text says its limit in another form than the template, with that whole sentence and
 * the limit every limited spend of the card has. Its rules text is in the form, and is checked like every other.
 */
const APPROVED_PLAYER_WORDS: Readonly<Record<string, { said: string; limit: object }>> = {
  "e2-lio-007": {
    said: "Then LIO gets 3 points (4 if Union founded is lasting) for placing influence in Poland, Belarus and Ukraine only.",
    limit: { in: { countries: ["poland", "belarus", "ukraine"] }, placeOnly: true },
  },
  "e2-lio-015": {
    said:
      "LIO adds 1 influence in Georgia, then gets 3 points for placing influence in Georgia, Ukraine and Kyrgyzstan " +
      "only. SAE chooses whether to crack down. Yes: SAE gets 3 points to place in the same way",
    limit: { in: { countries: ["georgia", "ukraine", "kyrgyzstan"] }, placeOnly: true },
  },
  "e2-sae-003": {
    said: "SAE gets 4 points (3 when LIO plays this) for placing influence, at most 1 in each country.",
    limit: { placeOnly: true, oncePerCountry: true },
  },
  "e2-lio-013": {
    said: "LIO adds 3 influence in India and gets 3 points to use on one action in East and South Asia.",
    limit: { in: { regions: ["east-south-asia"] } },
  },
  "e3-sae-008": {
    said: "SAE adds 3 influence in Syria and gets 1 point for placing influence in the Middle East and North Africa.",
    limit: { in: { regions: ["middle-east-north-africa"] }, placeOnly: true },
  },
  "e2-neu-009": {
    said: "A side that didn't gets 1 point to use outside East and South Asia.",
    limit: {
      in: {
        regions: [
          "americas",
          "europe",
          "eastern-europe-central-asia",
          "middle-east-north-africa",
          "sub-saharan-africa",
        ],
      },
    },
  },
  "e3-neu-009": {
    said: "If not, its rival gets 2 points for placing in the Middle East and North Africa, at most 1 in each country.",
    limit: { in: { regions: ["middle-east-north-africa"] }, placeOnly: true, oncePerCountry: true },
  },
};

/**
 * A card whose two limited spends have different limits, each said in the owner's approved words: one entry for each
 * spend, in the effect's order. Full-Scale Invasion lists its countries with "and" and says "for placing in Europe".
 */
const APPROVED_WORDS_PER_SPEND: Readonly<Record<string, readonly { said: string; limit: object }[]>> = {
  "e3-sae-004": [
    {
      said: "SAE gets 4 points for placing influence in Ukraine, Belarus and Crimea.",
      limit: { in: { countries: ["ukraine", "belarus", "crimea"] }, placeOnly: true },
    },
    { said: "No: LIO gets 1 point for placing in Europe.", limit: { in: { regions: ["europe"] }, placeOnly: true } },
  ],
};

/** The limit fields of a spend, all of them and nothing else. */
const limitOf = (step: Step): object =>
  Object.fromEntries(
    Object.entries(step).filter(([key]) => ["in", "placeOnly", "oncePerCountry", "flatCost"].includes(key)),
  );

const spend = (fields: object): Step => ({ op: "spendPoints", side: "lio", amount: 2, ...fields }) as Step;
const card = (effect: Step[], rules: string, playerText: string): Texts => ({
  id: "t",
  effect,
  text: { rules, playerText },
});

describe("the words of a spend's limits", () => {
  it("every card of the game says each limit its points have, and no other", () => {
    for (const c of FIRST_DECK_CARDS) {
      const one = APPROVED_PLAYER_WORDS[c.id];
      const own = one === undefined ? APPROVED_WORDS_PER_SPEND[c.id] : [one];
      if (own === undefined) {
        expect(wrongLimits(c), c.id).toEqual([]);
        continue;
      }
      // Without its approved sentences, only their limits are missing: no other claim passes.
      const playerText = own.reduce((words, { said }) => words.replace(said, ""), c.text.playerText ?? "");
      const rest = { ...c, text: { ...c.text, playerText } };
      expect(
        wrongLimits(rest).filter((found) => found !== "player: missing"),
        c.id,
      ).toEqual([]);
    }
  });

  it("the cards that say their limit in their own approved words say them whole, and each limit is that one", () => {
    for (const [id, { said, limit }] of Object.entries(APPROVED_PLAYER_WORDS)) {
      const card = FIRST_DECK_CARDS.find((c) => c.id === id)!;
      expect(card.text.playerText, id).toContain(said);
      const spends = spendsIn(card.effect)
        .map(({ step }) => step)
        .filter((step) => limitWords(step) !== "");
      expect(spends.length, id).toBeGreaterThan(0);
      for (const step of spends) expect(limitOf(step), id).toEqual(limit);
    }
  });

  it("a card with a limit for each spend says each whole, and its spends have those limits in that order", () => {
    for (const [id, each] of Object.entries(APPROVED_WORDS_PER_SPEND)) {
      const card = FIRST_DECK_CARDS.find((c) => c.id === id)!;
      for (const { said } of each) expect(card.text.playerText, id).toContain(said);
      const spends = spendsIn(card.effect)
        .map(({ step }) => step)
        .filter((step) => limitWords(step) !== "");
      expect(spends.map(limitOf), id).toEqual(each.map(({ limit }) => limit));
    }
  });

  it("every era's event says the limit its points have, whole, and each of its spends has that one", () => {
    for (const event of ERA_EVENTS) {
      const spends = spendsIn(event.effect).map(({ step }) => step);
      const wanted = EVENT_LIMITS[event.id];
      if (wanted === undefined) {
        expect(
          spends.filter((step) => limitWords(step) !== ""),
          event.id,
        ).toEqual([]);
        continue;
      }
      expect(spends.length, event.id).toBeGreaterThan(0);
      for (const step of spends) expect(step, event.id).toMatchObject(wanted.limit);
      expect(event.text.rules, event.id).toContain(wanted.said);
    }
  });

  it.each<[string, Step, string, string]>([
    [
      "a region",
      spend({ in: { regions: ["americas"] } }),
      "LIO spends 2 points on one action in the Americas.",
      "LIO gets 2 points to use on one action in the Americas.",
    ],
    [
      "countries",
      spend({ side: "sae", amount: 1, in: { countries: ["poland", "ukraine", "georgia"] } }),
      "SAE spends 1 point on actions in Poland, Ukraine or Georgia.",
      "SAE gets 1 point to use in Poland, Ukraine or Georgia.",
    ],
    [
      "placing only",
      spend({ in: { regions: ["europe", "sub-saharan-africa"] }, placeOnly: true }),
      "LIO spends 2 points placing influence in Europe or Sub-Saharan Africa.",
      "LIO gets 2 points for placing influence in Europe or Sub-Saharan Africa.",
    ],
    [
      "once per country",
      spend({ amount: 3, in: { regions: ["europe"] }, placeOnly: true, oncePerCountry: true }),
      "LIO spends 3 points placing influence in Europe, at most 1 in each country.",
      "LIO gets 3 points for placing influence in Europe, at most 1 in each country.",
    ],
    [
      "a flat cost",
      spend({ in: { countries: ["poland"] }, placeOnly: true, flatCost: true }),
      "LIO spends 2 points placing influence in Poland, at no added cost where SAE is in control.",
      "LIO gets 2 points for placing influence in Poland, at no added cost where SAE is in control.",
    ],
  ])("%s reads as the templates in deck-plan.md say", (_, step, rules, playerText) => {
    expect(wrongLimits(card([step], rules, playerText))).toEqual([]);
    expect(LIMITED.test(rules) && LIMITED.test(playerText)).toBe(true);
    // The templates also pass what playerTextPoints.test.ts asks of every card's words and amounts.
    expect(playerText).not.toMatch(SWING_ONLY);
    const amount = step.op === "spendPoints" ? step.amount : 0;
    expect([...playerText.matchAll(POINTS_SAID)].map((m) => Number(m[1]))).toEqual([amount]);
  });

  it("fails a text that leaves the limit out, names another place, or names one place too many", () => {
    const step = spend({ in: { countries: ["poland"] } });
    const said = (where: string) =>
      card([step], `LIO spends 2 points on one action${where}.`, `LIO gets 2 points to use on one action${where}.`);
    expect(wrongLimits(said(" in Poland"))).toEqual([]);
    expect(wrongLimits(said(""))).toEqual(["rules: missing", "player: missing"]);
    for (const wrong of [" in Ukraine", " in Poland or Ukraine"]) {
      expect(wrongLimits(said(wrong))).toEqual(["rules: missing", "rules: false", "player: missing", "player: false"]);
    }
  });

  // Second Chechen War, in the words the owner approved on 24 Dec 2026.
  it("takes a swap of amounts by who played the card in one phrase, and fails a wrong amount, side or place", () => {
    const at = (amount: number) => spend({ side: "sae", amount, in: { regions: ["eastern-europe-central-asia"] } });
    const swap: Step = { op: "if", cond: { op: "playedBy", side: "lio" }, then: [at(1)], else: [at(2)] };
    const where = "in Eastern Europe and Central Asia";
    const rules = `SAE spends 2 points on one action ${where}, or 1 if LIO played this card.`;
    const player = `Then SAE gets 2 points to use on one action ${where} (1 when LIO plays this).`;
    expect(wrongLimits(card([swap], rules, player))).toEqual([]);
    const each = `SAE gets 2 points to use on one action ${where}. When LIO plays this: SAE gets 1 point to use ${where}.`;
    expect(wrongLimits(card([swap], rules, each))).toEqual([]);
    const wrong: [string, string][] = [
      ["2 points", "3 points"],
      [" 1 if", " 2 if"],
      ["(1 when", "(2 when"],
      ["LIO", "SAE"],
      ["SAE", "LIO"],
      ["Eastern Europe and Central Asia", "Europe"],
    ];
    for (const [from, to] of wrong) {
      if (rules.includes(from)) {
        expect(wrongLimits(card([swap], rules.replace(from, to), player)), from).toContain("rules: missing");
      }
      if (player.includes(from)) {
        expect(wrongLimits(card([swap], rules, player.replace(from, to))), from).toContain("player: missing");
      }
    }
    // The smaller first would not say that the 2 go on one action.
    const turned = `SAE gets 1 point to use ${where} (2 when SAE plays this).`;
    expect(wrongLimits(card([swap], rules, turned))).toContain("player: missing");
    // A condition or a timing inside a branch is no plain swap.
    const lasting: Step = { op: "if", cond: { op: "has", marker: "proxy war" }, then: [at(1)] };
    const late: Step = { op: "trigger", hook: "turnEnd", do: [at(1)], duration: { kind: "turnEnd" } };
    for (const then of [[lasting], [late]]) {
      expect(wrongLimits(card([{ ...swap, then }], rules, player))).toContain("player: missing");
    }
    // One amount alone, and a swap the effect lacks.
    const bare = `SAE gets 2 points to use on one action ${where}.`;
    expect(wrongLimits(card([swap], rules, bare))).toEqual(["player: missing"]);
    expect(wrongLimits(card([at(2)], rules, player))).toEqual([
      "rules: missing",
      "rules: false",
      "player: missing",
      "player: false",
    ]);
  });

  it("fails a text that gives a limit to a spend without one, beside a spend that has one", () => {
    const effect = [spend({ in: { countries: ["poland"] } }), spend({ amount: 1 })];
    const said = (where: string) =>
      card(
        effect,
        `LIO spends 2 points on one action in Poland. LIO spends 1 point on actions${where}.`,
        `LIO gets 2 points to use on one action in Poland. LIO gets 1 more point to use${where}.`,
      );
    expect(wrongLimits(said(""))).toEqual([]);
    expect(wrongLimits(said(" in Ukraine"))).toEqual(["rules: false", "player: false"]);
  });

  it("fails a text that gives a spend without a limit the very words of one that has it", () => {
    const effect = [spend({ in: { countries: ["poland"] } }), spend({})];
    const rules = "LIO spends 2 points on one action in Poland.";
    const player = "LIO gets 2 points to use on one action in Poland.";
    expect(wrongLimits(card(effect, `${rules} ${rules}`, `${player} ${player}`))).toEqual([
      "rules: false",
      "player: false",
    ]);
  });

  it("takes a further spend's '1 more point', and a role for the spender only on a card that asks both sides", () => {
    const step = spend({ amount: 1, in: { countries: ["poland"] } });
    const rules = "LIO spends 1 point on actions in Poland.";
    const both = { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "a" } as Step;
    expect(wrongLimits(card([step], rules, "LIO gets 1 more point to use in Poland."))).toEqual([]);
    const role = "Both sides secretly choose whether to sign. That side gets 1 point to use in Poland.";
    expect(wrongLimits(card([both, step], rules, role))).toEqual([]);
    const refused = role.replace("That side", "The side that refused");
    expect(wrongLimits(card([both, step], rules, refused))).toEqual([]);
    expect(wrongLimits(card([step], rules, "That side gets 1 point to use in Poland."))).toContain("player: missing");
  });

  it("finds a limited spend at the end of the turn, whose points only place influence", () => {
    const step = spend({ amount: 1, in: { regions: ["europe"] } });
    const late: Step = { op: "trigger", hook: "turnEnd", do: [step], duration: { kind: "turnEnd" } };
    const rules = "At the end of this turn, LIO spends 1 point placing influence in Europe.";
    const playerText = "At the end of the turn, LIO gets 1 point for placing influence in Europe.";
    expect(wrongLimits(card([late], rules, playerText))).toEqual([]);
    expect(wrongLimits(card([step], rules, playerText))).toContain("rules: missing");
  });
});
