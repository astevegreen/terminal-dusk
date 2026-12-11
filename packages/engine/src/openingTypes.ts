// The opening's types (docs/design/core-loop.md, "Before turn 1: the opening"; #1073). types.ts re-exports them, so
// index.ts exports the same names.
import type { CountryId } from "./mapTypes.ts";
import type { Side } from "./types.ts";

/**
 * A map's opening, when its scenario has one: the influence each side places before turn 1, and the countries each
 * side may place it in. Setup data only, like the starting influence: a map without it has no opening.
 */
export type MapOpening = { influence: number; countries: Record<Side, CountryId[]> };

/**
 * The opening while it runs (opening.ts): the map's numbers, and the side that won the bid once it is decided.
 * No `winner`: the bid is still running. Gone once turn 1 starts. All of it is public.
 */
export type OpeningState = MapOpening & { winner?: Side };

/** What a bidContingency decision allows: any number left in the side's own Contingency deck (public already). */
export type BidOptions = { from: "contingency" };

/**
 * Both bids of the opening, revealed together (opening.ts): the number each side bid from its own Contingency deck,
 * and the side that bid higher; null on a tie, when both bid again.
 */
export type OpeningBid = { kind: "openingBid"; visibility: "public"; lio: number; sae: number; winner: Side | null };
