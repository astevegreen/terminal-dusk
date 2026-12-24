// The limits a card's spendPoints step may set (docs/design/cards/deck-plan.md, "Notation used in the era files"):
// `in` names the regions or countries its points may go to, and a `placeOnly` spend may also place at most once per
// country (`oncePerCountry`) and at 1 point wherever it goes (`flatCost`). A limit only narrows: the side's reach, the
// rival's influence and the regions Escalation has closed count as for any other spend. A region or country the game's
// map lacks opens nothing and is no error: the same cards are played on every map, and in games without one.
import type { SpendLimit, SpendStep } from "./placingTypes.ts";
import type { CountryId, PublicState } from "./types.ts";

/** The countries of `countries` that `step`'s limit leaves open, in the same order: all of them with no limit. */
export function within(state: PublicState, step: SpendStep, countries: CountryId[]): CountryId[] {
  const limit = step.in;
  if (limit === undefined) return countries;
  if ("countries" in limit) return countries.filter((id) => limit.countries.includes(id));
  const inRegions = (state.map?.countries ?? []).filter((c) => limit.regions.includes(c.region));
  const open = new Set(inRegions.map((c) => c.id));
  return countries.filter((id) => open.has(id));
}

/** `countries` inside the limit of the spendPoints step the top frame waits at: all of them when it waits at none. */
export function insideSpendLimit(state: PublicState, countries: CountryId[]): CountryId[] {
  const frame = state.stack.at(-1);
  const step = frame?.steps[frame.next];
  return step?.op === "spendPoints" ? within(state, step, countries) : countries;
}

const FLAGS = ["placeOnly", "oncePerCountry", "flatCost"] as const;

/**
 * Why `step` is malformed, or null. `play` and `cardPoints` are the engine's own (turn.ts): on a card's event they
 * would let its points make a tech race attempt. A flag is true or left out, and `oncePerCountry` and `flatCost` are
 * about placing, so they need `placeOnly`. Card data may hold anything here.
 */
export function badSpendPoints(step: SpendStep): string | null {
  if (step.play !== undefined || step.cardPoints !== undefined) {
    return "marks its points as a card played for its points (play or cardPoints), which only the engine may.";
  }
  const flag = FLAGS.find((key) => step[key] !== undefined && (step[key] as unknown) !== true);
  if (flag !== undefined) return `has points whose ${flag} is not true (leave it out otherwise).`;
  if (step.placeOnly === undefined && (step.oncePerCountry === true || step.flatCost === true)) {
    return "limits how its points place influence (oncePerCountry or flatCost) without placeOnly.";
  }
  return step.in === undefined ? null : badLimit(step.in);
}

/** Why `limit` is malformed, or null: it is a list of regions or one of countries, of 1 or more ids, each once. */
function badLimit(limit: SpendLimit): string | null {
  const bad = "limits its points to something other than one list of regions or of countries, each named once.";
  if (typeof limit !== "object" || limit === null) return bad;
  const [entry, ...others] = Object.entries(limit) as [string, unknown][];
  if (entry === undefined || others.length > 0) return bad;
  const [key, ids] = entry;
  if ((key !== "regions" && key !== "countries") || !Array.isArray(ids) || ids.length === 0) return bad;
  const named = ids.every((id) => typeof id === "string" && id.length > 0);
  return named && new Set(ids).size === ids.length ? null : bad;
}
