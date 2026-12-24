// Whether a decision places influence at a flat cost: 1 point each, a country the rival controls too. A card's step says
// so (the engine's PlaceOptions); every caller of placementCost passes this on, so the app never shows or charges 2.
import type { Decision } from "@terminal-dusk/engine";

export const flatCostOf = ({ options }: Decision): boolean => "flatCost" in options && options.flatCost === true;
