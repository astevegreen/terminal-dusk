// The 1991 to 2027 game (docs/design/eras.md, "Optional scenario: 2025–2027"; owner, 21 Nov 2026): 11 turns, four
// future cards entering on turn 10 and two on turn 11 (owner, 24 Dec 2026, #1106), and the regions scoring at the
// ends of turns 3, 5 and 11 only: Era 3 once, at the end of 2027, not also at the end of 2025. Played on the
// six-region map, as the base game is, so the scoring turns come from the engine's regionScored events.
import { describe, expect, it } from "vitest";
import { FIRST_DECK_SCENARIO } from "./firstDeckScenario.ts";
import { FUTURE_CARDS } from "./futureFiles.ts";
import { scenarioSetup } from "./scenario.ts";
import { SCENARIO_2025_2027 } from "./scenario2025To2027.ts";
import { SIX_REGION_MAP_SCENARIO } from "./sixRegionMapScenario.ts";
import { playScenario } from "./test/playScenario.ts";

const SIX_REGION_MAP = scenarioSetup(SIX_REGION_MAP_SCENARIO).map;
const FUTURE_IDS = FUTURE_CARDS.map((card) => card.id);
/** The turn each future card enters on, card by card (docs/design/cards/overhaul-future.md). */
const ENTRY_TURNS = {
  "ef-lio-001": 10,
  "ef-sae-001": 10,
  "ef-sae-002": 10,
  "ef-neu-001": 10,
  "ef-lio-003": 11,
  "ef-neu-003": 11,
};
const entering = (turn: number) =>
  Object.entries(ENTRY_TURNS)
    .filter(([, t]) => t === turn)
    .map(([id]) => id);

describe("the 2025-2027 scenario's file", () => {
  it("runs 11 turns with 2 plays each per turn and hands of 8, from Era 1", () => {
    expect(SCENARIO_2025_2027).toMatchObject({
      id: "2025-2027",
      turns: 11,
      playsPerTurn: 2,
      handSize: 8,
      firstEra: "era-1",
    });
    expect(SCENARIO_2025_2027.name).not.toMatch(/TEST|placeholder/i);
  });
  it("brings Era 2 in on turn 4, Era 3 on turn 6 and the future cards on turns 10 and 11, which extend Era 3", () => {
    expect(SCENARIO_2025_2027.eras?.map((e) => [e.era, e.turn, e.extendsEra ?? false])).toEqual([
      ["era-2", 4, false],
      ["era-3", 6, false],
      ["future-early", 10, true],
      ["future", 11, true],
    ]);
  });
  it("has the base game's Era 2 and Era 3 cards, and each future card in its own turn's entry only", () => {
    const [era2, era3, early, late] = SCENARIO_2025_2027.eras!;
    expect([era2!.cards, era3!.cards]).toEqual(FIRST_DECK_SCENARIO.eras!.map((e) => e.cards));
    expect([...early!.cards].sort()).toEqual(entering(10).sort());
    expect([...late!.cards].sort()).toEqual(entering(11).sort());
    expect(Object.keys(ENTRY_TURNS).sort()).toEqual([...FUTURE_IDS].sort());
  });
  it("plays on a map whose two future battleground lists are Era 3's (map-and-points.md)", () => {
    const list = (era: string) => SIX_REGION_MAP?.battlegrounds.find((b) => b.era === era)?.countries;
    expect(list("future")).toEqual(list("era-3"));
    expect(list("future-early")).toEqual(list("era-3"));
  });
});

describe("the 2025-2027 game played through", () => {
  it.each(["late-a", "late-b", "late-c"])(
    "ends after turn 11, each future card enters on its own turn, and the regions score at the ends of turns 3, 5 and 11 only (seed %s)",
    (seed) => {
      const { scoredTurns, eraTurns, firstSeen, last } = playScenario(
        SCENARIO_2025_2027,
        seed,
        SIX_REGION_MAP,
        FUTURE_IDS,
      );
      expect(last.public.status).toMatchObject({ kind: "over" });
      expect(last.public.turn).toBe(11);
      expect(eraTurns).toEqual({ "era-2": 4, "era-3": 6, "future-early": 10, future: 11 });
      expect(firstSeen).toEqual(ENTRY_TURNS);
      expect(scoredTurns).toEqual([3, 5, 11]);
    },
    60_000,
  );
});
