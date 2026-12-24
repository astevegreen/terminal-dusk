// The six-region map game as the host hands it to the app (A14, issue #439): the first deck's config with the
// six-region scenario's map, and nothing else of that scenario.
import { SIX_REGION_MAP_SCENARIO } from "@terminal-dusk/content";
import { describe, expect, it } from "vitest";
import {
  FIRST_DECK_NOTE,
  era1FreeConfig,
  SIX_REGION_MAP_NOTE,
  firstDeckConfig,
  scenario2025To2027Config,
  sixRegionMapConfig,
  sixRegionMapHandsConfig,
  sixRegionMapPlaysConfig,
} from "./firstDeck.ts";

describe("sixRegionMapConfig", () => {
  it("carries the six-region map, starting influence and home boxes included, equal to the scenario's map", () => {
    const { map } = sixRegionMapConfig().setup;
    expect(map).toEqual(SIX_REGION_MAP_SCENARIO.map);
    expect(map?.regions).toHaveLength(6);
    expect(map?.countries).toHaveLength(42);
  });
  it('plays with Credibility on, 2 a turn at Escalation 0-4 and none at 5-6 (owner, 11 Dec 2026: "Approve", #1099), in the base game and 2025-2027 alike', () => {
    const table = {
      bands: [
        { from: 0, required: 2 },
        { from: 5, required: 0 },
      ],
      gap: 1,
    };
    expect(sixRegionMapConfig().setup.map?.credibility).toEqual(table);
    expect(scenario2025To2027Config().setup.map?.credibility).toEqual(table);
  });
  it("is otherwise the first-deck config: the same hands, draw pile, turns, plays, hand size and eras", () => {
    expect(sixRegionMapConfig().setup).toEqual({ ...firstDeckConfig().setup, map: SIX_REGION_MAP_SCENARIO.map });
    expect(sixRegionMapConfig().matchId).toBe("six-region-map");
    expect(sixRegionMapConfig().players).toEqual(firstDeckConfig().players);
  });
  it("gives a fresh map each call, sharing nothing with another call or the scenario", () => {
    const a = sixRegionMapConfig().setup.map!;
    const b = sixRegionMapConfig().setup.map!;
    expect(a.countries).not.toBe(b.countries);
    a.countries[0]!.stability = 99;
    expect(b.countries[0]!.stability).not.toBe(99);
    expect(SIX_REGION_MAP_SCENARIO.map?.countries[0]?.stability).not.toBe(99);
  });
  it("has the base game's note, in a player's words, with no placeholder wording (#912)", () => {
    expect(SIX_REGION_MAP_NOTE).toBe(FIRST_DECK_NOTE);
    expect(SIX_REGION_MAP_NOTE).not.toMatch(/placeholder|six-region/i);
  });
});

// The owner's playtest of 3 plays a turn (#940, docs/proposals/plays-per-turn.md): Test mode starts this config.
describe("sixRegionMapPlaysConfig", () => {
  it("is the six-region game with only the plays a turn changed, here to 3", () => {
    const config = sixRegionMapPlaysConfig(3);
    expect(config.setup).toEqual({ ...sixRegionMapConfig().setup, playsPerTurn: 3 });
    expect(config.players).toEqual(sixRegionMapConfig().players);
    expect(config.matchId).toBe("six-region-map-3-plays");
  });
  it("leaves the base game at 2 plays a turn, with a hand of 8", () => {
    sixRegionMapPlaysConfig(3);
    expect(sixRegionMapConfig().setup.playsPerTurn).toBe(2);
    expect(firstDeckConfig().setup.playsPerTurn).toBe(2);
    expect(sixRegionMapPlaysConfig(3).setup.handSize).toBe(8);
  });

  it("starts the score track even, with SAE and LIO level, in every game on the map (owner, 19 Dec 2026)", () => {
    for (const config of [sixRegionMapConfig(), sixRegionMapPlaysConfig(3), scenario2025To2027Config()]) {
      expect(config.setup.map?.scoring?.track.start).toBe(0);
    }
  });
});

// The owner's test game (#1106, answer 6): hands of 6, a lead card and 3 plays. Only Test mode starts this config.
describe("sixRegionMapHandsConfig", () => {
  it("is the six-region game with the given hand size and plays a turn, under its own match id", () => {
    const config = sixRegionMapHandsConfig(6, 3);
    expect(config.setup).toEqual({ ...sixRegionMapConfig().setup, handSize: 6, playsPerTurn: 3 });
    expect(config.matchId).toBe("six-region-map-hand-6-3-plays");
  });
  it("leaves every shipped config at hands of 8 and 2 plays", () => {
    sixRegionMapHandsConfig(6, 3);
    for (const config of [firstDeckConfig(), sixRegionMapConfig(), scenario2025To2027Config(), era1FreeConfig()]) {
      expect([config.setup.handSize, config.setup.playsPerTurn]).toEqual([8, 2]);
    }
  });
});
