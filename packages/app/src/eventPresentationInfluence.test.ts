// The log line of a card's fixed change of influence (#1106).
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { GameNames } from "./displayText.ts";
import { logLine } from "./eventPresentation.ts";
import { testCountryName } from "./test/promptProps.ts";

const NAMES: GameNames = { card: (id) => id, era: (era) => era, region: (id) => id, country: testCountryName };

describe("eventPresentation: a card's fixed change of influence", () => {
  it("logs a card's fixed change of influence: whose it is, how much really changed, and where", () => {
    const changed = (change: number): GameEvent => ({
      kind: "influenceChanged",
      visibility: "public",
      side: "sae",
      country: "poland",
      change,
      source: "s4",
      by: "sae",
    });
    expect(logLine(changed(2), NAMES)).toBe("SAE gained 2 influence in Poland.");
    expect(logLine(changed(-1), NAMES)).toBe("SAE lost 1 influence in Poland.");
  });
});
