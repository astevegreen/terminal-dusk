// The Details panel's "Scoring now" section (#1101): each region's standing if the era scored now, in words, from the
// frame's public part. Points are the engine's regionStanding (the labels and the region header read the same).
import type { InfluenceEntry, PublicState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "./test/mapFixture.ts";
import { ScoringNow, scoringNowLines } from "./ScoringNow.tsx";

const fixturePub: PublicState = withMap(baseFrame()).view.public;
const sixMap = sixRegionMapConfig().setup.map!;
const era = sixMap.battlegrounds[0]!.era;
const pubWith = (influence: InfluenceEntry[], escalation = 0): PublicState => ({
  ...fixturePub,
  map: sixMap,
  era,
  influence,
  escalation,
});

describe("scoringNowLines: one line per region, as the header says it (#1101)", () => {
  const known = pubWith([
    { country: "italy", lio: 3, sae: 0 },
    { country: "poland", lio: 3, sae: 0 },
    { country: "greece", lio: 0, sae: 3 },
  ]);

  it("lists every region in the map's order with both sides' level and points", () => {
    const lines = scoringNowLines(known);
    expect(lines.map((l) => l.region)).toEqual(sixMap.regions.map((r) => r.name));
    expect(lines.find((l) => l.region === "Europe")?.text).toMatch(/^LIO ahead, 6 · SAE present, \d+$/);
  });

  it("says closed for a closed region", () => {
    const first = sixMap.regions.find((r) => r.id === sixMap.closingOrder[0])!.name;
    const lines = scoringNowLines(pubWith([], 3));
    expect(lines.find((l) => l.region === first)?.text).toBe(
      "LIO controls no country, 0 · SAE controls no country, 0 · closed",
    );
    expect(lines.filter((l) => l.text.endsWith("closed"))).toHaveLength(1);
  });

  it("has no lines on a map without scoring", () => {
    expect(scoringNowLines(fixturePub)).toEqual([]);
  });
});

describe("ScoringNow section", () => {
  it("renders a titled list, and nothing on a map without scoring", () => {
    const html = renderToString(<ScoringNow pub={pubWith([])} />);
    expect(html).toContain('data-testid="scoring-now"');
    expect(html).toContain("If the era scored now");
    expect(html).toContain("<strong>Europe</strong>");
    expect(renderToString(<ScoringNow pub={fixturePub} />)).toBe("");
  });
});
