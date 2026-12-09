// The drawn map (L2, #465): a shaded area per region, a marker per country with its name, both sides' influence,
// its controller's colour, stability and a battleground mark, the home boxes, the lines between neighbours and to
// the home boxes, closed regions greyed, and the countries the latest frame's events touched highlighted.
import { controller, isBattleground } from "@terminal-dusk/engine";
import type { CountryId, PublicState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { button, treeOf } from "../../online/test/screenTree.ts";
import { baseFrame, map as fixtureMap, withMap } from "../test/mapFixture.ts";
import type { Choice } from "../../promptChoices.tsx";
import { DrawnMap } from "./DrawnMap.tsx";
import { labelAt, leaderLines, markerExtent, neighbourPairs } from "./layout.ts";
import type { MapLayout } from "./layout.ts";
import { layoutFor } from "./layoutFor.ts";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";

const fixturePub: PublicState = withMap(baseFrame()).view.public;
const sixMap = sixRegionMapConfig().setup.map!;
const era = sixMap.battlegrounds[0]!.era;
const sixPub: PublicState = {
  ...fixturePub,
  map: sixMap,
  era,
  influence: [
    { country: "cuba", lio: 0, sae: 3 },
    { country: "poland", lio: 4, sae: 1 },
    { country: "iran", lio: 1, sae: 1 },
  ],
};

function drawn(pub: PublicState, touched: CountryId[] = [], layout: MapLayout = layoutFor(pub.map!)) {
  const regions: string[] = [];
  const element = <DrawnMap pub={pub} layout={layout} touched={new Set(touched)} onRegion={(id) => regions.push(id)} />;
  return { regions, tree: treeOf(element), html: renderToString(element) };
}

/** Each marker's html, by country id. */
function markersOf(html: string): Map<string, string> {
  const found = [...html.matchAll(/<li class="dm-marker" data-country="([^"]+)"[^>]*>.*?<\/li>/g)];
  return new Map(found.map((m) => [m[1]!, m[0]]));
}
const markerOf = (html: string, id: string): string => {
  const found = markersOf(html).get(id);
  if (found === undefined) throw new Error(`no marker for ${id}`);
  return found;
};
const touchedIn = (html: string): string[] =>
  [...markersOf(html)].filter(([, m]) => m.includes('data-touched="true"')).map(([id]) => id);

describe("the six-region map drawn", () => {
  const { html, tree } = drawn(sixPub);

  it("draws one marker per country, 42, each centred on its place in the layout (#772: CSS centres it)", () => {
    expect(markersOf(html).size).toBe(42);
    const p = SIX_REGION_LAYOUT.countries.cuba!;
    expect(markerOf(html, "cuba")).toContain(`left:${p.x}px;top:${p.y}px`);
  });

  it("tints one wash per region, draws no region rectangle, and puts a button named after the region over each, which zooms to it", () => {
    expect([...html.matchAll(/<path class="dm-tint" data-region="([^"]+)"/g)].map((m) => m[1])).toEqual(
      sixMap.regions.map((r) => r.id),
    );
    // A map with a picture is told apart by colour, not by region rectangles (#880).
    expect(html).not.toContain("dm-area");
    // The button's name is the region's, whatever its label shows (#773).
    expect(tree.buttons.map((b) => b.label)).toEqual(sixMap.regions.map((r) => r.name));
    const { tree: pressed, regions } = drawn(sixPub);
    button(pressed, "Europe").press();
    button(pressed, "The Americas").press();
    expect(regions).toEqual(["europe", "americas"]);
  });

  it("puts each region's label inside its button at the layout's place for it, no further left than Whole map frames (#772, #773)", () => {
    const framed = markerExtent(SIX_REGION_LAYOUT);
    for (const { id } of sixMap.regions) {
      const rect = SIX_REGION_LAYOUT.regions[id]!;
      const at = labelAt(SIX_REGION_LAYOUT, id);
      expect(at.x, id).toBeGreaterThanOrEqual(framed.x);
      expect(html, id).toMatch(
        new RegExp(
          `<button type="button" class="dm-region" data-region="${id}"[^>]*><span class="dm-label" style="left:${at.x - rect.x}px;top:${at.y - rect.y}px">`,
        ),
      );
    }
  });

  it("draws a line for each pair of neighbours once, and from each home box to its listed countries", () => {
    expect(html.match(/<line class="dm-link"/g)).toHaveLength(neighbourPairs(sixMap).length);
    for (const side of ["lio", "sae"] as const) {
      const lines = html.match(new RegExp(`<line class="dm-home-link" data-home="${side}"`, "g"));
      expect(lines).toHaveLength(sixMap.homeBox[side].length);
    }
    expect(html).toMatch(/<svg class="dm-lines" aria-hidden="true"/);
  });

  it("shows both home boxes with an emblem, HOME and the side's real name, and says LIO home and SAE home aloud", () => {
    const boxes = [...html.matchAll(/<li class="dm-home" data-home="(lio|sae)"[^>]*>(.*?)<\/li>/g)];
    expect(boxes.map((m) => m[2]!.match(/<span class="dm-sr">([^<]+)<\/span>/)![1])).toEqual(["LIO home", "SAE home"]);
    expect(boxes.map((m) => m[2]!.match(/<span class="dm-home-name">([^<]+)<\/span>/)![1])).toEqual([
      "United States",
      "Russia · China",
    ]);
    for (const [, , inside] of boxes) {
      expect(inside).toContain('<svg class="dm-home-emblem"');
      expect(inside).toContain('<span class="dm-home-tag">Home</span>');
    }
  });

  it("lights a neighbour line only for a country offered or tapped, never for one a move only touched (#880)", () => {
    const lit = (page: string) => (page.match(/<line class="dm-link"[^>]*data-lit="true"/g) ?? []).length;
    expect(lit(html)).toBe(0);
    const touched = drawn(sixPub, ["iran"]).html;
    const at = neighbourPairs(sixMap).filter(([a, b]) => a === "iran" || b === "iran").length;
    expect(at).toBeGreaterThan(0);
    expect(touchedIn(touched)).toEqual(["iran"]);
    expect(lit(touched)).toBe(0);
    const tapped = renderToString(
      <DrawnMap pub={sixPub} layout={layoutFor(sixMap)} touched={new Set()} onRegion={() => {}} pointed="iran" />,
    );
    expect(lit(tapped)).toBe(at);
  });

  it("lights the neighbour lines of a country the waiting decision offers (glow), and of no other", () => {
    const lit = (page: string) => (page.match(/<line class="dm-link"[^>]*data-lit="true"/g) ?? []).length;
    const offering = (countries: CountryId[]) => {
      const choices = new Map(
        countries.map((c): [CountryId, Choice] => [c, { label: c, value: c, hint: "" } as unknown as Choice]),
      );
      return renderToString(
        <DrawnMap
          pub={sixPub}
          layout={layoutFor(sixMap)}
          touched={new Set()}
          onRegion={() => {}}
          picks={{ choices, answer: () => {} }}
        />,
      );
    };
    const pairsOf = (...ids: string[]) =>
      neighbourPairs(sixMap).filter(([a, b]) => ids.includes(a) || ids.includes(b)).length;
    expect(pairsOf("iran")).toBeGreaterThan(0);
    expect(lit(offering(["iran"]))).toBe(pairsOf("iran"));
    expect(lit(offering(["iran", "cuba"]))).toBe(pairsOf("iran", "cuba"));
    // A decision that offers nothing on the map lights nothing: the dim countries do not light their lines.
    expect(lit(offering([]))).toBe(0);
  });

  it("tags each region's button with its tone, the number its tint takes, so its name takes the tone too", () => {
    const tones = [...html.matchAll(/<button type="button" class="dm-region" data-region="[^"]+" data-tone="(\d)"/g)];
    expect(tones.map((m) => m[1])).toEqual(["0", "1", "2", "3", "4", "5"]);
  });

  it("shows each country's short name, both sides' influence and stability, with the full name for a reader", () => {
    expect(markerOf(html, "cuba")).toMatch(
      /class="dm-name"[^>]*>Cuba<.*class="dm-lio"[^>]*>0<.*class="dm-sae"[^>]*>3</,
    );
    expect(markerOf(html, "saudi-arabia")).toContain(">S. Arabia<");
    expect(markerOf(html, "saudi-arabia")).toContain('title="Saudi Arabia"');
    const iran = sixMap.countries.find((c) => c.id === "iran")!;
    expect(markerOf(html, "iran")).toContain(`class="dm-stab"`);
    expect(markerOf(html, "iran")).toMatch(new RegExp(`class="dm-stab"[^>]*>${iran.stability}<`));
    const region = sixMap.regions.find((r) => r.id === iran.region)!.name;
    expect(markerOf(html, "iran")).toContain(`Iran: ${region}, LIO 1, SAE 1, stability ${iran.stability}`);
    // A country with no influence entry counts 0 for both sides.
    expect(markerOf(html, "japan")).toMatch(/class="dm-lio"[^>]*>0<.*class="dm-sae"[^>]*>0</);
  });

  it("colours each marker by its controller, as the engine's controller says", () => {
    expect(markerOf(html, "poland")).toContain('data-control="lio"');
    expect(markerOf(html, "cuba")).toContain('data-control="sae"');
    for (const c of sixMap.countries) {
      expect(markerOf(html, c.id)).toContain(`data-control="${controller(sixPub, c.id) ?? "none"}"`);
    }
  });

  it("marks exactly this era's battlegrounds", () => {
    const marked = [...markersOf(html)].filter(([, m]) => m.includes('data-battleground="true"')).map(([id]) => id);
    expect(marked).toEqual(sixMap.countries.filter((c) => isBattleground(sixPub, c.id)).map((c) => c.id));
    expect(marked.length).toBeGreaterThan(0);
    for (const id of marked) expect(markerOf(html, id)).toContain(", battleground");
  });
});

describe("the region standings on the labels (L8, #488; #773)", () => {
  it("shows both sides' standing on each of the six regions' labels, and none on a map without scoring", () => {
    const sides = (html: string): number => html.match(/class="dm-chip-side"/g)?.length ?? 0;
    expect(sides(drawn(sixPub).html)).toBe(2 * sixMap.regions.length);
    expect(sides(drawn(fixturePub).html)).toBe(0);
  });
});

describe("the highlight on the countries the latest frame touched", () => {
  it("marks exactly the touched countries, and none when nothing was touched", () => {
    expect(touchedIn(drawn(sixPub, ["iran", "poland"]).html)).toEqual(["poland", "iran"]);
    expect(touchedIn(drawn(sixPub).html)).toEqual([]);
  });
  it("gives each touched country the pulse's beat, so the pulse starts again for a new move (L9, #489)", () => {
    const layout = layoutFor(sixPub.map!);
    const pulsing = (beat: 0 | 1): string[] => {
      const html = renderToString(
        <DrawnMap pub={sixPub} layout={layout} touched={new Set(["iran"])} beat={beat} onRegion={() => {}} />,
      );
      return [...markersOf(html)].filter(([, m]) => m.includes(`data-pulse="${beat}"`)).map(([id]) => id);
    };
    expect(pulsing(0)).toEqual(["iran"]);
    expect(pulsing(1)).toEqual(["iran"]);
    // An untouched country has no beat, so its marker does not redraw when the beat flips.
    expect(markerOf(drawn(sixPub, ["iran"]).html, "poland")).not.toContain("data-pulse");
  });
});

describe("closed regions", () => {
  it("are greyed, wash and button, from the engine's closed regions; open ones are not", () => {
    const first = sixMap.closingOrder[0]!;
    const { html, tree } = drawn({ ...sixPub, escalation: 3 });
    const closed = [...html.matchAll(/<path class="dm-tint" data-region="([^"]+)" data-closed="true"/g)].map(
      (m) => m[1],
    );
    expect(closed).toEqual([first]);
    const name = sixMap.regions.find((r) => r.id === first)!.name;
    expect(tree.buttons.map((b) => b.label)).toContain(`${name} (closed)`);
    expect(drawn({ ...sixPub, escalation: 2 }).html).not.toContain('data-closed="true"');
  });
});

describe("any other map", () => {
  it("is drawn from its automatic layout: every country a marker, every region an area and a button", () => {
    const { html, tree } = drawn(fixturePub);
    expect([...markersOf(html).keys()]).toEqual(fixtureMap.countries.map((c) => c.id));
    expect(tree.buttons.map((b) => b.label)).toEqual(["Eastern Reach", "Western Shore"]);
    expect(markerOf(html, "w1")).toContain('data-control="lio"');
    expect(markerOf(html, "w1")).toMatch(/class="dm-lio"[^>]*>3<.*class="dm-sae"[^>]*>0</);
  });

  it("sizes its drawing to the layout, inside a map area that holds the wrapper", () => {
    const { html } = drawn(fixturePub);
    const { w, h } = layoutFor(fixtureMap).size;
    expect(html).toMatch(new RegExp(`^<div class="dm-view"><div class="dm-world" style="width:${w}px;height:${h}px"`));
  });
});

/** The six-region layout with stand-in art: a square shape per country and one border line. */
const withArt: MapLayout = {
  ...SIX_REGION_LAYOUT,
  art: {
    picture: "/world.webp",
    credit: "Picture credit",
    shapes: Object.fromEntries(sixMap.countries.map((c, i) => [c.id, `M${i} 0L${i + 1} 0L${i + 1} 1Z`])),
    borders: "M0 0L5 5",
  },
};

describe("the real-geography map (L3, #479)", () => {
  const { html } = drawn(sixPub, [], withArt);

  it("draws the picture first, at the drawing's size, hidden from readers and not draggable", () => {
    const { w, h } = withArt.size;
    expect(html).toMatch(
      new RegExp(
        `<div class="dm-world" data-art="true"[^>]*><img class="dm-picture" src="/world.webp" alt="" draggable="false" width="${w}" height="${h}"/>`,
      ),
    );
  });

  it("tints each region's countries in the region's tone, greyed when the region is closed", () => {
    const tints = [...html.matchAll(/<path class="dm-tint" data-region="([^"]+)"[^>]*d="([^"]+)"/g)];
    expect(tints.map((m) => m[1])).toEqual(sixMap.regions.map((r) => r.id));
    const europe = tints.find((m) => m[1] === "europe")![2]!;
    for (const c of sixMap.countries.filter((c) => c.region === "europe"))
      expect(europe).toContain(withArt.art!.shapes[c.id]!);
    const first = sixMap.closingOrder[0]!;
    const closed = drawn({ ...sixPub, escalation: 3 }, [], withArt).html;
    expect(
      [...closed.matchAll(/<path class="dm-tint" data-region="([^"]+)" data-closed="true"/g)].map((m) => m[1]),
    ).toEqual([first]);
  });

  it("draws the borders over the tints", () => {
    expect(html).toMatch(/<path class="dm-tint".*<path class="dm-borders" d="M0 0L5 5"/);
  });

  it("draws a leader line and a dot at the true place for each marker away from its country", () => {
    const leaders = leaderLines(withArt);
    const drawnLeaders = [
      ...html.matchAll(/<line class="dm-leader" data-country="([^"]+)" x1="(\d+)" y1="(\d+)" x2="(\d+)" y2="(\d+)"/g),
    ];
    expect(drawnLeaders.map((m) => m[1])).toEqual(leaders.map((l) => l.country));
    for (const [m, l] of drawnLeaders.map((m, i) => [m, leaders[i]!] as const))
      expect(m.slice(2).map(Number)).toEqual([l.from.x, l.from.y, l.to.x, l.to.y]);
    expect(html.match(/<circle class="dm-place"/g)).toHaveLength(leaders.length);
  });

  it("draws no picture, tints, borders or leader lines for a layout without art", () => {
    const plain = drawn(fixturePub).html;
    for (const part of ["dm-picture", "dm-tint", "dm-borders", "dm-leader", "dm-place", "data-art"])
      expect(plain).not.toContain(part);
  });
});
