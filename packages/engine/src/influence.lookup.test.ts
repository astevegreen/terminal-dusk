// The country index behind every influence lookup (#1055) is only a guess kept across states: these prove the
// answers are those of a plain search when the influence list is out of the map's order, when two maps alternate,
// and when a country is unknown.
import { describe, expect, it } from "vitest";
import { controller, createGame, placementCost } from "./index.ts";
import type { CountryId, PublicState, SetupMap } from "./index.ts";
import { ruleset } from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";

const started = (map: SetupMap = testMap()): PublicState => {
  const r = createGame(ruleset, mapSetup(map), "seed-1");
  if (!r.ok) throw new Error(r.error.code);
  return r.value.state.public;
};

/** controller and placementCost for both sides, for every country of `pub`'s map and one it does not know. */
const answers = (pub: PublicState): unknown[] =>
  [...pub.map!.countries.map((c) => c.id), "nowhere"].map((id: CountryId) => [
    id,
    controller(pub, id),
    placementCost(pub, "lio", id),
    placementCost(pub, "sae", id),
  ]);

/** The same answers worked out by searching the lists, as before #1055. */
const searched = (pub: PublicState): unknown[] =>
  [...pub.map!.countries.map((c) => c.id), "nowhere"].map((id: CountryId) => {
    const def = pub.map!.countries.find((c) => c.id === id);
    const entry = pub.influence!.find((e) => e.country === id);
    if (def === undefined || entry === undefined) return [id, null, null, null];
    const control =
      (["lio", "sae"] as const).find((s) => {
        const rival = s === "lio" ? "sae" : "lio";
        return entry[s] >= def.stability && entry[s] >= entry[rival] + def.stability;
      }) ?? null;
    const cost = (side: "lio" | "sae"): 1 | 2 | null => {
      const has = (c: CountryId): boolean => (pub.influence!.find((e) => e.country === c)?.[side] ?? 0) > 0;
      if (!has(id) && !def.neighbours.some(has) && !pub.map!.homeBox[side].includes(id)) return null;
      return control !== null && control !== side ? 2 : 1;
    };
    return [id, control, cost("lio"), cost("sae")];
  });

describe("influence lookups", () => {
  it("answer as a search does on a started game", () => {
    const pub = started();
    expect(answers(pub)).toEqual(searched(pub));
  });

  it("answer as a search does when the influence list is out of the map's order", () => {
    const pub = started();
    const reversed = { ...pub, influence: [...pub.influence!].reverse() };
    expect(answers(reversed)).toEqual(searched(reversed));
    expect(answers(reversed)).toEqual(answers(pub));
  });

  it("answer as a search does when two maps with the same countries in other orders alternate", () => {
    const map = testMap();
    const other = started({ ...map, countries: [...map.countries].reverse() });
    const pub = started(map);
    for (let i = 0; i < 3; i++) {
      expect(answers(pub)).toEqual(searched(pub));
      expect(answers(other)).toEqual(searched(other));
    }
    const byId = (rows: unknown[]): string[] => rows.map((r) => JSON.stringify(r)).sort();
    expect(byId(answers(other))).toEqual(byId(answers(pub)));
  });
});
