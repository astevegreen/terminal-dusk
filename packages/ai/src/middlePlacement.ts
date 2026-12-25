// Which placements Medium need not ask the rules about one by one (#1106; medium.ts, placementValues).
import { placementCost } from "@terminal-dusk/engine";
import type { CountryId, PlaceOptions, PublicState, Side } from "@terminal-dusk/engine";

/**
 * Whether placing in `country` leaves the same spend going: a point is left over, and another country still takes one at
 * a cost of 1. Such a placement adds 1 influence and asks again (engine, placing.ts): it draws nothing, moves no score,
 * ends no turn and sets nothing off, so only its country's part of the board differs from one to the next. The last
 * point is not one, nor is a country the rival controls with nothing left after it, nor an opening placement.
 */
export function isMiddlePlacement(
  pub: PublicState,
  side: Side,
  { points, countries, flatCost }: PlaceOptions,
  country: CountryId,
): boolean {
  if (pub.opening !== undefined) return false;
  const costOf = (id: CountryId): number | null => (flatCost === true ? 1 : placementCost(pub, side, id));
  const cost = costOf(country);
  return cost !== null && points - cost >= 1 && countries.some((id) => id !== country && costOf(id) === 1);
}
