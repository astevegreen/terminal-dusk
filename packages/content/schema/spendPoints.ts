// The card schema's spendPoints step, with the limits a card may put on its points (docs/design/cards/deck-plan.md,
// "Notation used in the era files"). It never has the engine's own `play` and `cardPoints` marks (card.ts, CardStep).
import "./zodSetup.ts";
import * as z from "zod";
import { countryId, regionId } from "./mapIds.ts";

/** A list of 1 or more ids, each once. */
const listOf = (id: typeof countryId, what: string) =>
  z
    .array(id)
    .min(1, { error: `A limit names at least one ${what}.` })
    .refine((ids) => new Set(ids).size === ids.length, { error: `A limit names each ${what} once.` });

/** Where the points may go: the countries of the named regions, or the named countries. */
const limit = z.union([
  z.strictObject({ regions: listOf(regionId, "region") }),
  z.strictObject({ countries: listOf(countryId, "country") }),
]);

const flag = z.literal(true).exactOptional();
const PLACE_ONLY = "Only points that just place influence (placeOnly) can be once per country or at a flat cost.";

export const spendPoints = z
  .strictObject({
    op: z.literal("spendPoints"),
    side: z.enum(["lio", "sae"]),
    amount: z.int().min(0),
    in: limit.exactOptional(),
    placeOnly: flag,
    oncePerCountry: flag,
    flatCost: flag,
  })
  .refine((step) => step.oncePerCountry === undefined || step.placeOnly === true, {
    error: PLACE_ONLY,
    path: ["oncePerCountry"],
  })
  .refine((step) => step.flatCost === undefined || step.placeOnly === true, { error: PLACE_ONLY, path: ["flatCost"] });
