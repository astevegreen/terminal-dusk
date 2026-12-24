// The fuzz checks for points a card's step limits (#1106, plan step 3b): whatever the game asks about such a spend stays
// inside the step's regions or countries, a spend that only places influence never offers anything else, a flat cost
// is 1 wherever it goes, and a country used once is not offered again. Worked out here from the step and the map.
import { controller } from "@terminal-dusk/engine";
import type { CountryId, Decision, GameState, Step } from "@terminal-dusk/engine";
import type { GameStep } from "./coverage.ts";

type SpendStep = Extract<Step, { op: "spendPoints" }>;

/** What the games reached, counted by checkLimits. */
export type LimitsSeen = {
  menu: number;
  placing: number;
  realign: number;
  cheaper: number;
  usedOnce: number;
  turnEnd: number;
};
export const noLimitsSeen = (): LimitsSeen => ({
  menu: 0,
  placing: 0,
  realign: 0,
  cheaper: 0,
  usedOnce: 0,
  turnEnd: 0,
});

/** The limited spendPoints step the game waits on, with its decision, or null. */
function waitingOn(state: GameState): { step: SpendStep; decision: Decision } | null {
  const frame = state.public.stack.at(-1);
  const step = frame?.steps[frame.next];
  const decision = state.public.pending[0];
  if (step?.op !== "spendPoints" || decision === undefined) return null;
  return step.in === undefined && step.placeOnly === undefined ? null : { step, decision };
}

/** The countries the game offers for `decision`. */
function offered({ options }: Decision): CountryId[] {
  if ("countries" in options) return options.countries;
  return "targets" in options ? options.targets : [];
}

/** Whether `step`'s own limit leaves `country` open. */
function insideLimit(state: GameState, step: SpendStep, country: CountryId): boolean {
  if (step.in === undefined) return true;
  if ("countries" in step.in) return step.in.countries.includes(country);
  return step.in.regions.includes(state.public.map?.countries.find((c) => c.id === country)?.region ?? "");
}

function checkOffer(state: GameState, seen: LimitsSeen): void {
  const waiting = waitingOn(state);
  if (waiting === null) return;
  const { step, decision } = waiting;
  const outside = offered(decision).filter((country) => !insideLimit(state, step, country));
  if (outside.length > 0) throw new Error(`a limited spend offers ${outside.join(", ")}, outside its limit`);
  if (step.placeOnly === true && decision.kind !== "placeInfluence") {
    throw new Error(`a spend that only places influence asks a ${decision.kind}`);
  }
  if (decision.kind === "chooseAction") seen.menu++;
  if (decision.kind === "realign") seen.realign++;
  if (decision.kind !== "placeInfluence") return;
  seen.placing++;
  if (state.public.turnEndFired) seen.turnEnd++;
}

/** Checks one step of a game: the placing it made under a limited spend, and the choice it leaves open. */
export function checkLimits({ before, events, after }: GameStep, seen: LimitsSeen): void {
  checkOffer(after, seen);
  if (after.public.map === undefined && waitingOn(after) !== null) throw new Error("a game without a map asks where");
  const waiting = before === null ? null : waitingOn(before);
  if (before === null || waiting === null || waiting.decision.kind !== "placeInfluence") return;
  const { step } = waiting;
  const placed = events.find((event) => event.kind === "influencePlaced");
  if (placed === undefined) throw new Error("a placing under a limited spend placed nothing");
  if (step.flatCost === true) {
    if (placed.cost !== 1) throw new Error(`a flat-cost influence in ${placed.country} cost ${placed.cost}`);
    const holder = controller(before.public, placed.country);
    if (holder !== null && holder !== placed.side) seen.cheaper++;
  }
  if (step.oncePerCountry !== true) return;
  seen.usedOnce++;
  const next = waitingOn(after);
  if (next === null || events.some((event) => event.kind === "pointsSpent")) return; // over, or another card's spend
  if (offered(next.decision).includes(placed.country)) throw new Error(`${placed.country} is offered a second time`);
}
