// A map's opening (docs/design/core-loop.md, "Before turn 1: the opening"; #1073): the influence each side places
// before turn 1, after the Contingency bid, and the countries each side may place it in. It has the shape of the
// engine's MapOpening and refuses what the engine's openingError refuses, each problem at its path. A map without
// `opening` has no opening.
import "./zodSetup.ts";
import * as z from "zod";

const name = z.string().min(1);

/** The influence each side places, a whole number 1 or more, and each side's list of at least one country. */
export const openingSchema = z.strictObject({
  influence: z.int().min(1),
  countries: z.strictObject({ lio: z.array(name).min(1), sae: z.array(name).min(1) }),
});

type OpeningMap = {
  countries: readonly { id: string }[];
  opening?: { countries: { lio: readonly string[]; sae: readonly string[] } };
};

/** Each list names known countries, each once, and no country is on both lists. */
export function checkOpening(map: OpeningMap, ctx: z.RefinementCtx): void {
  if (map.opening === undefined) return;
  const ids = new Set(map.countries.map((c) => c.id));
  const seen = new Set<string>();
  for (const side of ["lio", "sae"] as const) {
    map.opening.countries[side].forEach((id, i) => {
      const path = ["opening", "countries", side, i];
      if (!ids.has(id)) ctx.addIssue({ code: "custom", path, message: `Unknown country ${id}.` });
      else if (seen.has(id)) ctx.addIssue({ code: "custom", path, message: `${id} is listed twice in the opening.` });
      seen.add(id);
    });
  }
}
