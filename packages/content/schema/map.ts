// The map a scenario can carry (docs/design/map-and-points.md, "Map", "Influence" and "Escalation"): regions, their
// closing order, countries, each era's battlegrounds, the countries next to each home box, starting influence and
// scoring. It has the shape of the engine's SetupMap and refuses
// what the engine's createGame refuses in a map (mapChecks.ts), each problem at its path.
// scenario.types.test.ts checks it against the engine's type.
import "./zodSetup.ts";
import * as z from "zod";
import { checkScoring, scoringSchema } from "./mapScoring.ts";
import { checkTechRace, techRaceSchema } from "./mapTechRace.ts";
import { checkCredibility, credibilitySchema } from "./mapCredibility.ts";
import { checkOpening, openingSchema } from "./mapOpening.ts";

const name = z.string().min(1);

const region = z.strictObject({ id: name, name });

const country = z.strictObject({
  id: name,
  name,
  region: name,
  stability: z.int().min(1),
  neighbours: z.array(name),
});

/** One era's battleground countries, matched to the era by its name. It may be empty. */
const battlegroundList = z.strictObject({ era: name, countries: z.array(name) });

const influenceEntry = z.strictObject({ country: name, lio: z.int().min(0), sae: z.int().min(0) });

type MapShape = {
  regions: readonly { id: string }[];
  closingOrder: readonly string[];
  countries: readonly { id: string; region: string; neighbours: readonly string[] }[];
  battlegrounds: readonly { era: string; countries: readonly string[] }[];
  homeBox: { lio: readonly string[]; sae: readonly string[] };
  startingInfluence: readonly { country: string }[];
  scoring?: { track: { end: number; start: number }; regions: readonly { region: string }[] };
  techRace?: { steps: readonly unknown[]; escalateAt: number };
  credibility?: { bands: readonly { from: number; required: number }[] };
  opening?: { countries: { lio: readonly string[]; sae: readonly string[] } };
};

/** Region ids are not repeated, and each region holds at least one country. */
function checkRegions(map: MapShape, ctx: z.RefinementCtx): void {
  const seen = new Set<string>();
  map.regions.forEach((r, i) => {
    if (seen.has(r.id))
      ctx.addIssue({ code: "custom", path: ["regions", i, "id"], message: `Two regions share the id ${r.id}.` });
    seen.add(r.id);
  });
  const used = new Set(map.countries.map((c) => c.region));
  map.regions.forEach((r, i) => {
    // An empty id is already refused at the id; one problem gets one message.
    if (r.id !== "" && !used.has(r.id))
      ctx.addIssue({ code: "custom", path: ["regions", i], message: `Region ${r.id} has no country.` });
  });
}

/** Each region in the closing order is a known region, listed once. Its length is checked by its schema. */
function checkClosingOrder(map: MapShape, ctx: z.RefinementCtx): void {
  const regionIds = new Set(map.regions.map((r) => r.id));
  const seen = new Set<string>();
  map.closingOrder.forEach((id, i) => {
    const path = ["closingOrder", i];
    if (!regionIds.has(id)) ctx.addIssue({ code: "custom", path, message: `Unknown region ${id}.` });
    else if (seen.has(id)) ctx.addIssue({ code: "custom", path, message: `${id} is listed twice.` });
    seen.add(id);
  });
}

/** Country ids are not repeated, and each country is in a known region. */
function checkCountries(map: MapShape, ctx: z.RefinementCtx): void {
  const regionIds = new Set(map.regions.map((r) => r.id));
  const seen = new Set<string>();
  map.countries.forEach((c, i) => {
    if (seen.has(c.id)) {
      ctx.addIssue({ code: "custom", path: ["countries", i, "id"], message: `Two countries share the id ${c.id}.` });
    }
    seen.add(c.id);
    if (!regionIds.has(c.region)) {
      ctx.addIssue({ code: "custom", path: ["countries", i, "region"], message: `Unknown region ${c.region}.` });
    }
  });
}

/** Each neighbour is a known country other than itself, listed once, that lists this country back. */
function checkAdjacency(map: MapShape, ctx: z.RefinementCtx): void {
  const byId = new Map<string, MapShape["countries"][number]>();
  for (const c of map.countries) if (!byId.has(c.id)) byId.set(c.id, c);
  map.countries.forEach((c, i) => {
    const seen = new Set<string>();
    c.neighbours.forEach((n, j) => {
      const path = ["countries", i, "neighbours", j];
      const other = byId.get(n);
      let message: string | null = null;
      if (n === c.id) message = `Country ${c.id} lists itself as a neighbour.`;
      else if (seen.has(n)) message = `Country ${c.id} lists neighbour ${n} twice.`;
      else if (!other) message = `Country ${c.id} names unknown neighbour ${n}.`;
      else if (!other.neighbours.includes(c.id))
        message = `Country ${c.id} lists ${n}, but ${n} does not list ${c.id}.`;
      seen.add(n);
      if (message) ctx.addIssue({ code: "custom", path, message });
    });
  });
}

/** Each side's home-box list names known countries, each once; a country may be next to both home boxes. */
function checkHomeBox(map: MapShape, ctx: z.RefinementCtx): void {
  const ids = new Set(map.countries.map((c) => c.id));
  for (const side of ["lio", "sae"] as const) {
    const seen = new Set<string>();
    map.homeBox[side].forEach((id, j) => {
      const path = ["homeBox", side, j];
      if (!ids.has(id))
        ctx.addIssue({ code: "custom", path, message: `The ${side} home box names unknown country ${id}.` });
      else if (seen.has(id)) ctx.addIssue({ code: "custom", path, message: `The ${side} home box names ${id} twice.` });
      seen.add(id);
    });
  }
}

/**
 * No era has two battleground lists, and each list names known countries, each once. Which eras need a list is
 * checked by the scenario, which knows its eras (scenario.ts).
 */
function checkBattlegrounds(map: MapShape, ctx: z.RefinementCtx): void {
  const ids = new Set(map.countries.map((c) => c.id));
  const eras = new Set<string>();
  map.battlegrounds.forEach((list, i) => {
    if (eras.has(list.era)) {
      ctx.addIssue({ code: "custom", path: ["battlegrounds", i, "era"], message: `Era ${list.era} has two lists.` });
    }
    eras.add(list.era);
    const seen = new Set<string>();
    list.countries.forEach((id, j) => {
      const path = ["battlegrounds", i, "countries", j];
      if (!ids.has(id)) ctx.addIssue({ code: "custom", path, message: `Unknown country ${id}.` });
      else if (seen.has(id)) ctx.addIssue({ code: "custom", path, message: `${id} is listed twice.` });
      seen.add(id);
    });
  });
}

/** Each starting-influence entry names a known country not already listed. Amounts are checked by their schema. */
function checkInfluence(map: MapShape, ctx: z.RefinementCtx): void {
  const ids = new Set(map.countries.map((c) => c.id));
  const seen = new Set<string>();
  map.startingInfluence.forEach((e, i) => {
    const path = ["startingInfluence", i, "country"];
    if (!ids.has(e.country)) ctx.addIssue({ code: "custom", path, message: `Unknown country ${e.country}.` });
    else if (seen.has(e.country)) ctx.addIssue({ code: "custom", path, message: `${e.country} is listed twice.` });
    seen.add(e.country);
  });
}

/**
 * The checks across the map's parts. A map with no regions or no countries is already refused at that list, and
 * nothing else in it can be checked, so it gets only that one message.
 */
function checkMap(map: MapShape, ctx: z.RefinementCtx): void {
  if (map.regions.length === 0 || map.countries.length === 0) return;
  const checks = [
    checkRegions,
    checkClosingOrder,
    checkCountries,
    checkAdjacency,
    checkBattlegrounds,
    checkHomeBox,
    checkInfluence,
    checkScoring,
    checkTechRace,
    checkCredibility,
    checkOpening,
  ];
  for (const check of checks) check(map, ctx);
}

/**
 * A scenario's map. No other fields are allowed at any level. A country left out of startingInfluence starts at 0.
 * `closingOrder` names the three regions that close as Escalation reaches 3, 4 and 5, one per threshold, in that
 * order (docs/design/map-and-points.md, "Thresholds close regions"). `battlegrounds` holds one list per era, matched by
 * the era's name; lists for eras the scenario does not use are allowed and never read. `scoring` is optional: a map
 * without it never scores (mapScoring.ts). `techRace` is optional too: a map without it has no tech race
 * (mapTechRace.ts), and so is `credibility`: a map without it has Credibility off (mapCredibility.ts). `opening` too:
 * a map without it has no opening before turn 1 (mapOpening.ts).
 */
export const mapSchema = z
  .strictObject({
    regions: z.array(region).min(1),
    closingOrder: z.array(name).length(3),
    countries: z.array(country).min(1),
    battlegrounds: z.array(battlegroundList),
    homeBox: z.strictObject({ lio: z.array(name), sae: z.array(name) }),
    startingInfluence: z.array(influenceEntry),
    opening: openingSchema.exactOptional(),
    scoring: scoringSchema.exactOptional(),
    techRace: techRaceSchema.exactOptional(),
    credibility: credibilitySchema.exactOptional(),
  })
  .superRefine(checkMap);
