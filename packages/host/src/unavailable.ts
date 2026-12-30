// Why a choice cannot be sent now, in one short line (#916; Decision (architect) on #916). Worked out from the frame
// alone, so every transport has it, online games too: its public part, through the engine's own public-data helpers
// (`placementCost`, `isRegionClosed`, docs/architecture.md, Decision 6). The app shows the line and never sends the choice;
// it works out no rule itself (hard rules 1 and 2).
import { insideSpendLimit, isRegionClosed, placementCost } from "@terminal-dusk/engine";
import type { AnswerValue, CountryId, PublicState, RegionId } from "@terminal-dusk/engine";
import { flatCostOf } from "./flatCost.ts";
import type { Frame } from "./types.ts";

/** Why `answer` cannot be sent now, in one short line; null when nothing stops it. */
export type Unavailable = (answer: AnswerValue) => string | null;

/** A country the map shows but cannot take for this decision, and why. */
export type ClosedChoice = { country: CountryId; why: string };

/** A placing the points left do not pay for: one influence costs 2 where the rival controls the country. */
export const NOT_ENOUGH_POINTS = "Not enough points";

/** A country the side has no influence in or next to. */
export const OUT_OF_REACH = "Out of reach: place next to your influence";

/** A country next to one the side placed in with these same points: the countries in reach are fixed when the points
 *  start going to placing (the engine's placing.ts). Its next points reach there, which may come in the same play. */
export const NOT_IN_REACH_YET = "Not in reach yet: you placed next to it just now";

/** A region Escalation closed to interventions and realignments, from `level` on. */
export const closedLine = (level: number): string => `Closed while Escalation is ${level} or more`;

/** The lowest Escalation level that closes `region`, or null when it is open now (closed now, so one up to now does). */
function closingLevel(state: PublicState, region: RegionId): number | null {
  if (!isRegionClosed(state, region)) return null;
  for (let level = 0; level <= (state.escalation ?? 0); level++) {
    if (isRegionClosed({ ...state, escalation: level }, region)) return level;
  }
  return null;
}

/** Why `country` is closed for an intervention or a realignment now, or null when its region is open. */
function closedWhy(state: PublicState, country: CountryId): string | null {
  const region = state.map?.countries.find((c) => c.id === country)?.region;
  if (region === undefined) return null;
  const level = closingLevel(state, region);
  return level === null ? null : closedLine(level);
}

/** Whether the frame's decision acts on countries whose regions Escalation may close: realign, or an intervention. */
function closesRegions(frame: Frame): boolean {
  const d = frame.decision;
  if (d === null) return false;
  if (d.kind === "realign") return true;
  return d.kind === "chooseAction" && "actions" in d.options && d.options.actions.includes("intervene");
}

/**
 * Why each answer to the frame's decision cannot be sent: "Not enough points" for a placing that costs more than the
 * points left, and a closed region's line for a realignment or an intervention there. Null for every other answer.
 */
export function unavailableIn(frame: Frame): Unavailable {
  const decision = frame.decision;
  const state = frame.view.public;
  return (answer) => {
    if (decision === null || answer.kind !== decision.kind) return null;
    if (answer.kind === "placeInfluence" && "points" in decision.options && !("actions" in decision.options)) {
      const cost = placementCost(state, decision.side, answer.country, flatCostOf(decision));
      return cost !== null && cost > decision.options.points ? NOT_ENOUGH_POINTS : null;
    }
    const country = "country" in answer ? answer.country : null;
    if (country === null || !closesRegions(frame)) return null;
    return closedWhy(state, country);
  };
}

/**
 * The map's countries the frame's decision leaves out because Escalation closed their region, in map order, each with
 * its line: for a realignment, or an action menu that offers an intervention. Only those the card's own limit leaves
 * open: no other would open at a lower Escalation. Empty for any other decision.
 */
export function closedChoices(frame: Frame): ClosedChoice[] {
  if (!closesRegions(frame)) return [];
  const state = frame.view.public;
  const countries = insideSpendLimit(
    state,
    (state.map?.countries ?? []).map((c) => c.id),
  );
  return countries.flatMap((country) => {
    const why = closedWhy(state, country);
    return why === null ? [] : [{ country, why }];
  });
}

/**
 * The map's countries the frame's placing leaves out because the side cannot reach them, in map order, each with its
 * line. Not those the card's own limit leaves out, which no influence would open to it; nor one the side has influence
 * in, which it reaches: that one has had its one influence from the card (`oncePerCountry`). Empty for any other
 * decision, and in the opening before turn 1, whose countries are a list of its own.
 */
export function outOfReachChoices(frame: Frame): ClosedChoice[] {
  const { decision } = frame;
  const state = frame.view.public;
  if (decision?.kind !== "placeInfluence" || !("countries" in decision.options) || state.opening !== undefined)
    return [];
  const { side } = decision;
  const listed = new Set(decision.options.countries);
  const has = new Set((state.influence ?? []).filter((entry) => entry[side] > 0).map((entry) => entry.country));
  const countries = insideSpendLimit(
    state,
    (state.map?.countries ?? []).map((c) => c.id),
  );
  return countries.flatMap((country) => {
    if (listed.has(country) || has.has(country)) return [];
    return [{ country, why: placementCost(state, side, country) === null ? OUT_OF_REACH : NOT_IN_REACH_YET }];
  });
}
