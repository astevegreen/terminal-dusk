// Each EventKind's presentation entry says how long its beat is (#885): the type check keeps the map exhaustive (hard
// rule 9), and this test pins which kinds play no beat of their own. A marker's beat depends on the marker: a lasting one
// plays a beat, on which its chip comes in (#920); a plain one plays none.
import type { EventKind } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { beatOf, eventPresentation } from "./eventPresentation.ts";

// The era scoring's cap (scoringCapped: the walk shows it) and a Credibility excuse (credibilityExcused: nothing moves,
// the log line says why) play none either.
const NO_BEAT: EventKind[] = [
  "cardDrawn",
  "cardDrawnHidden",
  "regionScored",
  "openingRevealed",
  "scoringCapped",
  "credibilityExcused",
];

describe("the beat of each event kind", () => {
  it("gives every kind but the marker a beat of 0 or 1", () => {
    for (const [kind, entry] of Object.entries(eventPresentation)) {
      if (kind !== "marker") expect([0, 1], kind).toContain(entry.beat);
    }
  });

  it("gives a lasting marker a beat and a plain marker none (#920)", () => {
    expect(beatOf({ kind: "marker", visibility: "public", label: "proxy war", lasting: true })).toBe(1);
    expect(beatOf({ kind: "marker", visibility: "public", label: "proxy war" })).toBe(0);
    expect(beatOf({ kind: "marker", visibility: "public", label: "drew", value: 5 })).toBe(0);
  });

  it("plays no beat for the card draws, the scoring (the walk shows it) or the lead cards (their panel shows them)", () => {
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
