import { legalAnswers } from "@terminal-dusk/engine";
import type { AnswerValue, GameState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { chooseDefault, defaultAnswer } from "./defaultAnswer.ts";
import type { Costs } from "./defaultAnswer.ts";
import { firstDeckRuleset, sixRegionMapConfig } from "./firstDeck.ts";
import { hostCreate } from "./hostCreate.ts";
import { ruleset } from "./test/match.ts";
import { started } from "./test/play.ts";

const OPS: Record<string, number> = { a: 3, b: 1, c: 2, d: 1 };
const COST: Record<string, number> = { x: 2, y: 1, z: 1 };
const costs: Costs = { opsOf: (card) => OPS[card] ?? 0, costOf: (country) => COST[country] ?? 0 };
const play = (card: string, as: "event" | "points"): AnswerValue => ({ kind: "playCardAs", card, as });

describe('chooseDefault: one answer per Decision kind (owner, 21 Nov 2026: "Take all")', () => {
  it("extraPlay: pass", () => {
    const legal: AnswerValue[] = [{ kind: "playCardAs", card: "b", as: "points" }, { kind: "pass" }];
    expect(chooseDefault("extraPlay", legal, costs)).toEqual({ kind: "pass" });
  });

  it("realign: stop, leaving the attempts unmade", () => {
    const legal: AnswerValue[] = [
      { kind: "realign", country: "x" },
      { kind: "realign", country: null },
    ];
    expect(chooseDefault("realign", legal, costs)).toEqual({ kind: "realign", country: null });
  });

  it("yesNo: no", () => {
    const legal: AnswerValue[] = [
      { kind: "yesNo", yes: true },
      { kind: "yesNo", yes: false },
    ];
    expect(chooseDefault("yesNo", legal, costs)).toEqual({ kind: "yesNo", yes: false });
  });

  it("rivalEventOrder: before", () => {
    const legal: AnswerValue[] = [
      { kind: "rivalEventOrder", event: "after" },
      { kind: "rivalEventOrder", event: "before" },
    ];
    expect(chooseDefault("rivalEventOrder", legal, costs)).toEqual({ kind: "rivalEventOrder", event: "before" });
  });

  describe("chooseAction", () => {
    const realign: AnswerValue = { kind: "chooseAction", action: "realign" };
    const place: AnswerValue = { kind: "chooseAction", action: "place" };
    const pass: AnswerValue = { kind: "chooseAction", action: "pass" };
    const intervene: AnswerValue = { kind: "chooseAction", action: "intervene", country: "y" };
    const tech: AnswerValue = { kind: "chooseAction", action: "techRace" };
    it("pass when the menu offers it", () => {
      expect(chooseDefault("chooseAction", [realign, tech, pass], costs)).toEqual(pass);
    });
    it("no pass: realign (then stop), before placing or intervening", () => {
      expect(chooseDefault("chooseAction", [place, intervene, realign, tech], costs)).toEqual(realign);
    });
    it("no pass and no realign: place", () => {
      expect(chooseDefault("chooseAction", [place, intervene, tech], costs)).toEqual(place);
    });
    it("only interventions: the first target, in map order", () => {
      const other: AnswerValue = { kind: "chooseAction", action: "intervene", country: "z" };
      expect(chooseDefault("chooseAction", [intervene, other, tech], costs)).toEqual(intervene);
    });
  });

  it("placeInfluence: the cheapest country, the first in map order on a tie", () => {
    const legal: AnswerValue[] = ["x", "y", "z"].map((country) => ({ kind: "placeInfluence", country }));
    expect(chooseDefault("placeInfluence", legal, costs)).toEqual({ kind: "placeInfluence", country: "y" });
  });

  it("chooseCard: the card with the fewest points, the first in hand order on a tie", () => {
    const legal: AnswerValue[] = ["a", "c", "b", "d"].map((card) => ({ kind: "chooseCard", card }));
    expect(chooseDefault("chooseCard", legal, costs)).toEqual({ kind: "chooseCard", card: "b" });
  });

  it("playCardAs: the card with the fewest points, played for its points", () => {
    const legal = [
      play("a", "event"),
      play("a", "points"),
      play("d", "event"),
      play("d", "points"),
      play("b", "points"),
    ];
    expect(chooseDefault("playCardAs", legal, costs)).toEqual(play("d", "points"));
  });

  it("playCardAs with no play for points offered: the cheapest legal play, never null", () => {
    expect(chooseDefault("playCardAs", [play("a", "event"), play("d", "event")], costs)).toEqual(play("d", "event"));
  });

  it("discardCards: the cards with the fewest points (from either hand: the list is the engine's)", () => {
    const legal: AnswerValue[] = [
      ["a", "c"],
      ["a", "b"],
      ["c", "b"],
      ["c", "d"],
      ["b", "d"],
    ].map((cards) => ({
      kind: "discardCards",
      cards,
    }));
    expect(chooseDefault("discardCards", legal, costs)).toEqual({ kind: "discardCards", cards: ["b", "d"] });
  });

  it("bidContingency (the opening's bid, #1073): the lowest number", () => {
    const legal: AnswerValue[] = [4, 2, 6].map((value) => ({ kind: "bidContingency", value }));
    expect(chooseDefault("bidContingency", legal, costs)).toEqual({ kind: "bidContingency", value: 2 });
  });

  it("openingOrder (the bid winner's choice, #1097): second, the order before the choice, seeing the rival's placing", () => {
    const legal: AnswerValue[] = [
      { kind: "openingOrder", place: "first" },
      { kind: "openingOrder", place: "second" },
    ];
    expect(chooseDefault("openingOrder", legal, costs)).toEqual({ kind: "openingOrder", place: "second" });
  });

  it("null only when there is no legal answer", () => {
    expect(chooseDefault("yesNo", [], costs)).toBeNull();
    expect(chooseDefault("playCardAs", [], costs)).toBeNull();
  });
});

describe("defaultAnswer on a real game", () => {
  it("is always one of the engine's legal answers, and null for a side with nothing waiting", () => {
    const host = started();
    const state = host.secret.state;
    for (const side of ["lio", "sae"] as const) {
      const answer = defaultAnswer(ruleset, state, side);
      expect(legalAnswers(ruleset, state, side)).toContainEqual(answer);
    }
  });

  it("placeInfluence: 1 point before 2, and at a flat cost the first country, as each costs 1 there", () => {
    const created = hostCreate(firstDeckRuleset, sixRegionMapConfig(), "s", 0);
    if (!created.ok) throw new Error(created.error.code);
    const { state } = created.value.secret;
    const [held, free] = state.public.map!.countries.map((c) => c.id);
    const placing = (rule: { flatCost?: true }): GameState => {
      const pub = {
        ...state.public,
        pending: [
          {
            id: "d1",
            side: "lio" as const,
            kind: "placeInfluence" as const,
            options: { points: 2, countries: [held!, free!], ...rule },
          },
        ],
        influence: state.public.influence!.map((e) => ({ ...e, lio: 1, sae: e.country === held ? 9 : 0 })),
      };
      delete (pub as Partial<typeof pub>).opening;
      return { ...state, public: pub };
    };
    expect(defaultAnswer(firstDeckRuleset, placing({}), "lio")).toEqual({ kind: "placeInfluence", country: free });
    expect(defaultAnswer(firstDeckRuleset, placing({ flatCost: true }), "lio")).toEqual({
      kind: "placeInfluence",
      country: held,
    });
  });
});
