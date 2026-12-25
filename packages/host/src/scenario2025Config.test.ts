// The optional 2025-2027 game as the host hands it to the app (#601): 11 turns, the future cards on turns 10 and 11, on the
// six-region map, whose future battleground list must be Era 3's because Era 3 scores once, at the end of turn 11.
import { ERA_1_CARDS, FUTURE_CARDS, SCENARIO_2025_2027 } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import {
  SCENARIO_2025_2027_NOTE,
  firstDeckConfig,
  firstDeckRuleset,
  futureBattlegroundsMatchEra3,
  scenario2025To2027Config,
} from "./firstDeck.ts";
import { hostCreate } from "./index.ts";

describe("scenario2025To2027Config", () => {
  it("is 11 turns of 2 plays with hands of 8, as the scenario file says", () => {
    const { setup } = scenario2025To2027Config();
    expect(setup.turns).toBe(11);
    expect(setup.turns).toBe(SCENARIO_2025_2027.turns);
    expect(setup.playsPerTurn).toBe(SCENARIO_2025_2027.playsPerTurn);
    expect(setup.handSize).toBe(SCENARIO_2025_2027.handSize);
  });
  it("starts with Era 1's cards, and brings Era 2 on turn 4, Era 3 on turn 6 and the future cards on turns 10 and 11", () => {
    const { setup } = scenario2025To2027Config();
    expect(setup.deck).toEqual(ERA_1_CARDS.map((c) => c.id));
    expect(setup.hands).toEqual({ lio: [], sae: [] });
    expect(setup.eras?.map((e) => [e.era, e.turn, e.extendsEra ?? false])).toEqual([
      ["era-2", 4, false],
      ["era-3", 6, false],
      ["future-early", 10, true],
      ["future", 11, true],
    ]);
    const added = (era: string) => FUTURE_CARDS.filter((c) => c.era === era).map((c) => c.id);
    expect([...setup.eras![2]!.cards].sort()).toEqual(added("future-early").sort());
    expect([...setup.eras![3]!.cards].sort()).toEqual(added("future").sort());
  });
  it("plays on the six-region map, whose future battlegrounds are Era 3's", () => {
    const { map } = scenario2025To2027Config().setup;
    expect(map?.regions).toHaveLength(6);
    expect(futureBattlegroundsMatchEra3(map!)).toBe(true);
  });
  it("starts through hostCreate with the ruleset that knows the future cards", () => {
    const r = hostCreate(firstDeckRuleset, scenario2025To2027Config(), "future-seed", 0);
    expect(r.ok).toBe(true);
  });
  it("has its own match id, the same players as the base game, and a note naming 2027 and 11 turns", () => {
    expect(scenario2025To2027Config().matchId).toBe("2025-2027");
    expect(scenario2025To2027Config().players).toEqual(firstDeckConfig().players);
    expect(SCENARIO_2025_2027_NOTE).toMatch(/2027/);
    expect(SCENARIO_2025_2027_NOTE).toMatch(/11 turns/);
  });
  it("gives a fresh config each call", () => {
    expect(scenario2025To2027Config().setup.deck).not.toBe(scenario2025To2027Config().setup.deck);
    expect(scenario2025To2027Config().setup.map).not.toBe(scenario2025To2027Config().setup.map);
  });
});

describe("scenario2025To2027Config on a given map", () => {
  type GivenMap = NonNullable<Parameters<typeof scenario2025To2027Config>[0]>;
  const sixRegion = (): GivenMap => scenario2025To2027Config().setup.map!;
  /** The six-region map with each of the named eras' battleground lists changed. */
  const changed = (eras: string[], change: (countries: string[]) => string[]): GivenMap => {
    const map = sixRegion();
    return {
      ...map,
      battlegrounds: map.battlegrounds.map((b) =>
        eras.includes(b.era) ? { ...b, countries: change(b.countries) } : b,
      ),
    };
  };
  const without = (era: string): GivenMap => {
    const map = sixRegion();
    return { ...map, battlegrounds: map.battlegrounds.filter((b) => b.era !== era) };
  };
  const dropFirst = (countries: string[]) => countries.slice(1);
  const REFUSAL = /future battlegrounds must be Era 3's/;

  it("plays on a given map whose future battlegrounds are Era 3's", () => {
    const given = changed(["era-3", "future-early", "future"], dropFirst);
    expect(scenario2025To2027Config(given).setup.map).toEqual(given);
  });
  it("refuses a map whose future list alone, or Era 3 list alone, was changed", () => {
    for (const era of ["future", "era-3"]) {
      expect(() => scenario2025To2027Config(changed([era], dropFirst)), era).toThrow(REFUSAL);
    }
  });
  it("refuses a future list that swaps one country for another", () => {
    const era3 = sixRegion().battlegrounds.find((b) => b.era === "era-3")!.countries;
    const other = sixRegion().countries.find((c) => !era3.includes(c.id))!.id;
    const swapped = changed(["future"], (c) => [...dropFirst(c), other]);
    expect(() => scenario2025To2027Config(swapped)).toThrow(REFUSAL);
  });
  it("refuses a list for the older future cards that is not Era 3's, and takes one that is", () => {
    // The turn 10 entry's own list (#1106).
    const early = (countries: (era3: string[]) => string[]) => {
      const era3 = sixRegion().battlegrounds.find((b) => b.era === "era-3")!.countries;
      return changed(["future-early"], () => countries(era3));
    };
    expect(() => scenario2025To2027Config(early(dropFirst))).toThrow(REFUSAL);
    expect(() => scenario2025To2027Config(early((era3) => era3.toReversed()))).not.toThrow();
  });
  it("refuses a map with no future list or no Era 3 list", () => {
    for (const era of ["future", "era-3"]) {
      expect(() => scenario2025To2027Config(without(era)), era).toThrow(REFUSAL);
    }
  });
});

describe("futureBattlegroundsMatchEra3", () => {
  const { map } = scenario2025To2027Config().setup;
  it("is false when the future list differs from Era 3's", () => {
    const changed = {
      ...map!,
      battlegrounds: map!.battlegrounds.map((b) =>
        b.era === "future" ? { ...b, countries: b.countries.slice(1) } : b,
      ),
    };
    expect(futureBattlegroundsMatchEra3(changed)).toBe(false);
  });
  it("is false when the map has no future list or no Era 3 list", () => {
    const without = (era: string) => ({ ...map!, battlegrounds: map!.battlegrounds.filter((b) => b.era !== era) });
    expect(futureBattlegroundsMatchEra3(without("future"))).toBe(false);
    expect(futureBattlegroundsMatchEra3(without("era-3"))).toBe(false);
  });
  it("ignores the order of the countries", () => {
    const reversed = {
      ...map!,
      battlegrounds: map!.battlegrounds.map((b) =>
        b.era === "future" ? { ...b, countries: b.countries.toReversed() } : b,
      ),
    };
    expect(futureBattlegroundsMatchEra3(reversed)).toBe(true);
  });

  it("opens with the score at 0, even, as the base game does (owner, 19 Dec 2026)", () => {
    const created = hostCreate(firstDeckRuleset, scenario2025To2027Config(), "even-start", 0);
    if (!created.ok) throw new Error(created.error.code);
    expect(created.value.frames.lio.view.public.score).toBe(0);
    expect(created.value.frames.sae.view.public.score).toBe(0);
  });
});
