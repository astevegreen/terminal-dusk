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
