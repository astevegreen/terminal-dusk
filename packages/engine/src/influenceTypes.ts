// The types of a card's fixed change of influence (#1106; influenceStep.ts). types.ts re-exports the event's, so
// index.ts exports it.
import type { CountryId } from "./mapTypes.ts";
import type { CardId, Side } from "./types.ts";

/** A step that adds `amount` (1 or more) to `side`'s influence in `country`, or removes it: no choice, no points. */
export type InfluenceStep = {
  op: "addInfluence" | "removeInfluence";
  side: Side;
  country: CountryId;
  amount: number;
};

/**
 * A card's effect changed `side`'s own influence in `country` by `change`: above 0 added, below 0 removed. It is the
 * change really made, never 0, so a removal that stopped at 0 says how much came off. `side` is whose influence it
 * is; `source` is the card whose effect ran and `by` the side that picked or played it, a rival's card included. An
 * era's event (eraEvents.ts), which nobody plays, is its `source` with no `by`.
 */
export type InfluenceChanged = {
  kind: "influenceChanged";
  visibility: "public";
  side: Side;
  country: CountryId;
  change: number;
  source: CardId;
  by?: Side;
};
