// The regions and countries a card may name (#1106): those of the six-region map, the game's own, so a slip of the pen
// in a card file is refused here with the name it got wrong. The engine never checks this: on another map, or none, a
// step about a country that is not there does nothing (the engine's spendLimit.ts).
import "./zodSetup.ts";
import * as z from "zod";
import raw from "../scenarios/six-region-map.json" with { type: "json" };

const REGIONS: ReadonlySet<string> = new Set(raw.map.regions.map((region) => region.id));
const COUNTRIES: ReadonlySet<string> = new Set(raw.map.countries.map((country) => country.id));

export const regionId = z.string().refine((id) => REGIONS.has(id), {
  error: (issue) => `The map has no region "${String(issue.input)}".`,
});
export const countryId = z.string().refine((id) => COUNTRIES.has(id), {
  error: (issue) => `The map has no country "${String(issue.input)}".`,
});
