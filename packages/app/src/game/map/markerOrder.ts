// The order the drawn map's countries stand in the page, which is the order Tab visits them (#1021). A dimmed country
// with a reason is a Tab stop, so a keyboard-only player can read why (#916), but a closed region or a placing the
// points do not pay for adds a dozen of them: they come after every other country, so Tab walks the picks first.
// No positive tabindex: the page's own Tab order stays whole.
import type { MapPicks } from "./mapPicks.ts";

/** `countries` with those a waiting decision dims and gives a reason for last, each group in the map's own order.
 *  The same list comes back when no decision waits or none has a reason. */
export function inTabOrder<C extends { id: string }>(
  countries: readonly C[],
  picks: MapPicks | undefined,
): readonly C[] {
  if (picks === undefined || picks.choices.size === 0) return countries;
  const hasReason = (c: C): boolean => {
    const choice = picks.choices.get(c.id);
    return choice?.disabled === true && choice.why !== undefined;
  };
  if (!countries.some(hasReason)) return countries;
  return [...countries.filter((c) => !hasReason(c)), ...countries.filter(hasReason)];
}
