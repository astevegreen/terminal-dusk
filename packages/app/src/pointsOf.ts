// A ruleset's card points, kept apart from displayText.ts so the first page load needs none of that file (#1031).
import type { Ruleset } from "@terminal-dusk/engine";
import type { CardPoints } from "./displayText.ts";

/** A ruleset's card points (each card's `ops`), for the hand strip. Display data only. */
export const pointsOf =
  (ruleset: Pick<Ruleset, "cards">): CardPoints =>
  (card) =>
    ruleset.cards.find((c) => c.id === card)?.ops;
