// A scenario map's opening (#1073; docs/design/core-loop.md, "Before turn 1: the opening"): the influence each side
// places before turn 1 and each side's list are scenario data, refused at their path when the engine's createGame
// would refuse them. The six-region map, the map of every shipped six-region game (base game, 2025-2027), has the
// owner's decided opening: List B and 7 influence each (owner, 11 Dec 2026).
import { describe, expect, it } from "vitest";
import raw from "../scenarios/six-region-map.json" with { type: "json" };
import testMapRaw from "../scenarios/test-map.json" with { type: "json" };
import { scenarioSetup } from "../src/scenario.ts";
import { scenarioSchema } from "./scenario.ts";

type Opening = { influence: number; countries: { lio: string[]; sae: string[] } };
type Data = { map: { opening?: Opening; [key: string]: unknown }; [key: string]: unknown };

/** The paths of every problem the schema finds after `change` edits the six-region scenario's opening. */
const paths = (change: (o: Opening, s: Data) => void): unknown[][] => {
  const s = JSON.parse(JSON.stringify(raw)) as Data;
  change(s.map.opening!, s);
  const r = scenarioSchema.safeParse(s);
  return r.success ? [] : r.error.issues.map((i) => [...i.path]);
};

describe("a scenario map's opening", () => {
  it("the six-region map has List B and 7 influence each", () => {
    expect(scenarioSchema.parse(raw).map?.opening).toEqual({
      influence: 7,
      countries: {
        lio: ["canada", "mexico", "united-kingdom", "france", "germany", "italy", "japan", "israel"],
        sae: ["belarus", "kazakhstan", "kyrgyzstan", "tajikistan", "serbia", "north-korea", "cuba", "syria"],
      },
    });
  });

  it("the test map has none, so its games keep starting on turn 1", () => {
    expect(scenarioSchema.parse(testMapRaw).map?.opening).toBeUndefined();
  });

  it("accepts the six-region map's opening (so each refusal below is caused by its own change)", () => {
    expect(paths(() => {})).toEqual([]);
  });

  it("refuses no influence, or a fraction", () => {
    expect(paths((o) => (o.influence = 0))).toEqual([["map", "opening", "influence"]]);
    expect(paths((o) => (o.influence = 1.5))).toEqual([["map", "opening", "influence"]]);
  });

  it("refuses an empty list", () => {
    expect(paths((o) => (o.countries.sae = []))).toEqual([["map", "opening", "countries", "sae"]]);
  });

  it("refuses an unknown country, one listed twice, and one on both lists, at the entry", () => {
    expect(paths((o) => (o.countries.lio[0] = "atlantis"))).toEqual([["map", "opening", "countries", "lio", 0]]);
    expect(paths((o) => (o.countries.lio[1] = "canada"))).toEqual([["map", "opening", "countries", "lio", 1]]);
    expect(paths((o) => (o.countries.sae[0] = "canada"))).toEqual([["map", "opening", "countries", "sae", 0]]);
  });

  it("is copied into the engine's setup", () => {
    expect(scenarioSetup(scenarioSchema.parse(raw)).map?.opening).toEqual(scenarioSchema.parse(raw).map?.opening);
  });
});
