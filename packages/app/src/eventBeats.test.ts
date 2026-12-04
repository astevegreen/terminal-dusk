// Each EventKind's presentation entry says how long its beat is (#885): the type check keeps the map exhaustive (hard
// rule 9), and this test pins which kinds play no beat of their own.
import type { EventKind } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { eventPresentation } from "./eventPresentation.ts";

const NO_BEAT: EventKind[] = ["cardDrawn", "cardDrawnHidden", "regionScored", "openingRevealed", "marker"];

describe("the beat of each event kind", () => {
  it("gives every kind a beat of 0 or 1", () => {
    for (const entry of Object.values(eventPresentation)) expect([0, 1]).toContain(entry.beat);
  });

  it("plays no beat for the card draws, the scoring (the walk shows it), the opening picks (their panel shows them) or a marker", () => {
    const silent = Object.entries(eventPresentation)
      .filter(([, entry]) => entry.beat === 0)
      .map(([kind]) => kind)
      .sort();
    expect(silent).toEqual([...NO_BEAT].sort());
  });

  it("plays a beat for each placing, realignment and intervention", () => {
    expect(eventPresentation.influencePlaced.beat).toBe(1);
    expect(eventPresentation.realigned.beat).toBe(1);
    expect(eventPresentation.intervened.beat).toBe(1);
  });
});
