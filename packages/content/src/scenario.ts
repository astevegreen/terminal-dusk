// Turns a scenario file into the parts of the engine's Setup it decides. The engine hard-codes no deck;
// the default lives here (docs/design/contingency-deck.md, "The deck").
import type { Setup } from "@terminal-dusk/engine";
import type { Scenario } from "../schema/scenario.ts";

/** The Contingency deck a side, or the World deck, gets when the scenario names none: six cards numbered 1 to 6. */
export const DEFAULT_CONTINGENCY: readonly number[] = Object.freeze([1, 2, 3, 4, 5, 6]);

/** The scenario's own parts of a Setup. The caller adds the seed hash, the hands (empty) and the draw pile. */
export type ScenarioSetup = Pick<
  Setup,
  "turns" | "playsPerTurn" | "handSize" | "firstEra" | "eras" | "contingency" | "map" | "abilities"
>;

type ScenarioMap = NonNullable<Scenario["map"]>;

/**
 * A fresh copy of the scenario's map: no array or object is shared with the scenario. `scoring`, `techRace` and
 * `credibility` only when it has them.
 */
function copyMap(map: ScenarioMap): NonNullable<Setup["map"]> {
  const copy: NonNullable<Setup["map"]> = {
    regions: map.regions.map(({ id, name }) => ({ id, name })),
    closingOrder: [...map.closingOrder],
    countries: map.countries.map(({ id, name, region, stability, neighbours }) => ({
      id,
      name,
      region,
      stability,
      neighbours: [...neighbours],
    })),
    battlegrounds: map.battlegrounds.map(({ era, countries }) => ({ era, countries: [...countries] })),
    homeBox: { lio: [...map.homeBox.lio], sae: [...map.homeBox.sae] },
    startingInfluence: map.startingInfluence.map(({ country, lio, sae }) => ({ country, lio, sae })),
  };
  if (map.scoring !== undefined) {
    const { track, maxMove, regions } = map.scoring;
    copy.scoring = {
      track: { end: track.end, start: track.start },
      ...(maxMove === undefined ? {} : { maxMove }),
      regions: regions.map(({ region, present, ahead, all }) => ({ region, present, ahead, all })),
    };
  }
  if (map.techRace !== undefined) {
    const { steps, success, escalateAt } = map.techRace;
    copy.techRace = { steps: steps.map(({ name, cost }) => ({ name, cost })), success, escalateAt };
  }
  if (map.credibility !== undefined) {
    const { bands, gap } = map.credibility;
    copy.credibility = { bands: bands.map(({ from, required }) => ({ from, required })), gap };
  }
  if (map.opening !== undefined) {
    const { influence, countries } = map.opening;
    copy.opening = { influence, countries: { lio: [...countries.lio], sae: [...countries.sae] } };
  }
  return copy;
}

/**
 * The setup fields a scenario decides, as fresh arrays and objects. `firstEra`, `eras`, `map` and `abilities` are left out when
 * the scenario has none.
 */
export function scenarioSetup(scenario: Scenario): ScenarioSetup {
  const result: ScenarioSetup = {
    turns: scenario.turns,
    playsPerTurn: scenario.playsPerTurn,
    handSize: scenario.handSize,
    contingency: {
      lio: [...(scenario.contingency?.lio ?? DEFAULT_CONTINGENCY)],
      sae: [...(scenario.contingency?.sae ?? DEFAULT_CONTINGENCY)],
      world: [...(scenario.contingency?.world ?? DEFAULT_CONTINGENCY)],
    },
  };
  if (scenario.firstEra !== undefined) result.firstEra = scenario.firstEra;
  if (scenario.eras !== undefined) {
    result.eras = scenario.eras.map(({ era, turn, cards, extendsEra, eraEvent }) => ({
      era,
      turn,
      cards: [...cards],
      ...(extendsEra === true ? { extendsEra } : {}),
      ...(eraEvent === undefined ? {} : { eraEvent }),
    }));
  }
  if (scenario.map !== undefined) result.map = copyMap(scenario.map);
  if (scenario.abilities !== undefined) {
    const { lio, sae } = scenario.abilities;
    result.abilities = { lio: { ...lio }, sae: { ...sae } };
  }
  return result;
}
