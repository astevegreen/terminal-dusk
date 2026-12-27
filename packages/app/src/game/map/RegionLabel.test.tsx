// Region labels on the map (#773; standings since L8, #488): each label shows the region's name, zero to three pips
// per side for present, ahead and every battleground (docs/design/map-and-points.md, Scoring), the points each side
// would score now from the engine's regionStanding (whose points are regionScore's, proved in the engine's
// regionScore.test.ts), and "closed" when Escalation has closed the region. Public information only.
import type { InfluenceEntry, PublicState, RegionStanding } from "@terminal-dusk/engine";
import { regionStanding, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { DrawnMap } from "./DrawnMap.tsx";
import { layoutFor } from "./layoutFor.ts";
import { labelAt } from "./layout.ts";
import { standingLabel, standingWords } from "./RegionLabel.tsx";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";

const fixturePub: PublicState = withMap(baseFrame()).view.public;
const sixMap = sixRegionMapConfig().setup.map!;
const era = sixMap.battlegrounds[0]!.era;

/** The six-region map in its first era with `influence`: Europe's battlegrounds are Germany, Poland and Serbia. */
const pubWith = (influence: InfluenceEntry[], escalation = 0): PublicState => ({
  ...fixturePub,
  map: sixMap,
  era,
  influence,
  escalation,
});

const drawn = (pub: PublicState): string =>
  renderToString(<DrawnMap pub={pub} layout={layoutFor(pub.map!)} touched={new Set()} onRegion={() => {}} />);

/** Each region's label, from its button's start to its end, by region id. */
function labelsOf(html: string): Map<string, string> {
  const found = [...html.matchAll(/<button type="button" class="dm-region" data-region="([^"]+)".*?<\/button>/g)];
  return new Map(found.map((m) => [m[1]!, m[0]]));
}
const labelOf = (pub: PublicState, region: string): string => labelsOf(drawn(pub)).get(region)!;

/** A side's pips and points on a label, as a player sees them: ["present", 1 pip, "2"]. */
function sideOf(label: string, side: "lio" | "sae"): { level: string; pips: number; points: string } {
  const start = new RegExp(`<span class="dm-chip-side" data-side="${side}" data-level="([a-z]+)">`).exec(label)!;
  const rest = label.slice(start.index);
  const part = rest.slice(0, rest.indexOf('<span class="dm-points">') + 60);
  return {
    level: start[1]!,
    pips: (part.match(/<span class="dm-pip"><\/span>/g) ?? []).length,
    points: /<span class="dm-points">(\d+)<\/span>/.exec(part)![1]!,
  };
}

describe("each region label shows its name, each side's pips and its points now (#773)", () => {
  // Europe: Italy (stability 3) is not a battleground; Poland (3), Germany (4) and Serbia (2) are.
  const known = pubWith([
    { country: "italy", lio: 3, sae: 0 },
    { country: "poland", lio: 3, sae: 0 },
    { country: "greece", lio: 0, sae: 3 },
  ]);

  it("shows the name, two pips and 6 points for a side ahead, one pip and 2 points for a side present", () => {
    const label = labelOf(known, "europe");
    expect(label).toContain('<span class="dm-label-name">Europe</span>');
    expect(sideOf(label, "lio")).toEqual({ level: "ahead", pips: 2, points: "6" });
    expect(sideOf(label, "sae")).toEqual({ level: "present", pips: 1, points: "2" });
    expect(label.indexOf('data-side="lio"')).toBeLessThan(label.indexOf('data-side="sae"'));
    expect(label).toMatch(/>LIO<span class="dm-pips">/);
    expect(label).toMatch(/>SAE<span class="dm-pips">/);
  });

  it("shows three pips for every battleground", () => {
    const all = pubWith([
      { country: "germany", lio: 0, sae: 4 },
      { country: "poland", lio: 0, sae: 3 },
      { country: "serbia", lio: 0, sae: 2 },
    ]);
    expect(sideOf(labelOf(all, "europe"), "sae")).toEqual({ level: "all", pips: 3, points: "11" });
  });

  it("shows the approved layout's short region names, and names the button and the reader's line in full", () => {
    const label = labelOf(known, "middle-east-north-africa");
    expect(label).toContain('<span class="dm-label-name">Mid. East &amp; N. Africa</span>');
    expect(label).toContain('aria-label="Middle East and North Africa"');
    expect(drawn(known)).toContain(">Middle East and North Africa, if it scored now:");
  });

  it("shows zero pips and 0 points for a side with no influence in a region", () => {
    const label = labelOf(pubWith([{ country: "italy", lio: 3, sae: 0 }]), "europe");
    expect(sideOf(label, "sae")).toEqual({ level: "none", pips: 0, points: "0" });
    for (const [, other] of labelsOf(drawn(pubWith([])))) {
      expect(sideOf(other, "lio").pips + sideOf(other, "sae").pips).toBe(0);
    }
  });

  it("shows the points the engine works out for every region, whatever the influence", () => {
    const pub = pubWith([
      { country: "taiwan", lio: 3, sae: 0 },
      { country: "crimea", lio: 0, sae: 2 },
      { country: "mexico", lio: 2, sae: 0 },
      { country: "nigeria", lio: 0, sae: 1 },
      { country: "iran", lio: 0, sae: 3 },
    ]);
    const labels = labelsOf(drawn(pub));
    expect([...labels.keys()]).toEqual(sixMap.regions.map((r) => r.id));
    for (const amounts of sixMap.scoring!.regions) {
      const standing = regionStanding(pub, amounts);
      for (const side of ["lio", "sae"] as const)
        expect(sideOf(labels.get(amounts.region)!, side).points).toBe(String(standing[side].points));
    }
  });

  it("changes when influence changes control", () => {
    expect(sideOf(labelOf(pubWith([{ country: "italy", lio: 2, sae: 0 }]), "europe"), "lio").pips).toBe(0);
    expect(sideOf(labelOf(pubWith([{ country: "italy", lio: 3, sae: 0 }]), "europe"), "lio").pips).toBe(1);
  });

  it("puts each label at its place on the map, from the region button's corner", () => {
    const rect = SIX_REGION_LAYOUT.regions["europe"]!;
    const at = labelAt(SIX_REGION_LAYOUT, "europe");
    expect(labelOf(pubWith([]), "europe")).toContain(
      `<span class="dm-label" style="left:${at.x - rect.x}px;top:${at.y - rect.y}px">`,
    );
  });

  it("keeps each region's button named after the region, and tells a reader the whole standing", () => {
    const html = drawn(known);
    expect(labelsOf(html).get("europe")).toContain('aria-label="Europe" aria-describedby="dm-standing-europe"');
    expect(html).toContain(
      '<span id="dm-standing-europe" hidden="">Europe, if it scored now: LIO ahead, 6 points; SAE present, 2 points.</span>',
    );
  });
});

describe('"closed" shows on a label when Escalation has closed the region (#773)', () => {
  const first = sixMap.closingOrder[0]!;
  const name = sixMap.regions.find((r) => r.id === first)!.name;

  it("shows closed on that region only, and says it in the button's name", () => {
    const labels = labelsOf(drawn(pubWith([], 3)));
    expect(labels.get(first)).toContain('<span class="dm-label-closed">closed</span>');
    expect(labels.get(first)).toContain(`aria-label="${name} (closed)"`);
    expect([...labels.values()].filter((l) => l.includes("dm-label-closed"))).toHaveLength(1);
  });

  it("shows no closed while the region is open", () => {
    expect(drawn(pubWith([], 2))).not.toContain("dm-label-closed");
  });
});

describe("a standing in words, for each level and each side", () => {
  for (const side of ["lio", "sae"] as const) {
    const name = side.toUpperCase();
    it(`${name}: controls no country, with 0 points`, () => {
      expect(standingWords(side, { level: "none", points: 0 })).toBe(`${name} controls no country, 0`);
    });
    it(`${name}: present, ahead and holds every battleground, each with its points`, () => {
      expect(standingWords(side, { level: "present", points: 3 })).toBe(`${name} present, 3`);
      expect(standingWords(side, { level: "ahead", points: 6 })).toBe(`${name} ahead, 6`);
      expect(standingWords(side, { level: "all", points: 11 })).toBe(`${name} holds every battleground, 11`);
    });
  }

  it("reads aloud as the region's name, then each side's level in full and its points", () => {
    const standing: RegionStanding = { lio: { level: "all", points: 11 }, sae: { level: "none", points: 0 } };
    expect(standingLabel("Europe", standing)).toBe(
      "Europe, if it scored now: LIO holds every battleground, 11 points; SAE 0 points.",
    );
  });
});

describe("a map without scoring", () => {
  it("labels each region with its name alone", () => {
    const html = drawn(fixturePub);
    expect(fixturePub.map?.scoring).toBeUndefined();
    expect(html).toContain('<span class="dm-label-name">Eastern Reach</span>');
    expect(html).not.toContain("dm-chip-side");
    expect(html).not.toContain("dm-standing-");
  });
});
