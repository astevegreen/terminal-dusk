// A glowing badge tapped on the whole map zooms into its region (#772; docs/design/screen-layout.md, A turn, step 5)
// by framing the region's countries, as Whole map frames them all: never the region's rectangle, which for the
// Americas is the drawing's full height, so on a phone it fitted at the whole map's own scale and the tap never left
// the whole map. Where even the region's countries frame no closer than the whole map, `frame` moves nothing and says
// so, and the tap then acts as it does zoomed in. Decision (architect) on #772.
import type { Country } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { FakeElement, viewOf } from "../../test/fakeElement.ts";
import { MARKER, markerExtent, regionExtent } from "./layout.ts";
import type { MapLayout } from "./layout.ts";
import { controlMap } from "./mapControl.ts";
import { resolveTap } from "./mapTaps.ts";
import type { TapContext } from "./mapTaps.ts";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";

const sixMap = sixRegionMapConfig().setup.map!;

/** The map as ZoomableMap wires it, on a map area of `w` x `h` px. */
function mapOn(layout: MapLayout, w: number, h: number) {
  const viewport = new FakeElement(w, h);
  const wrapper = new FakeElement();
  const frame = { extent: markerExtent(layout), countries: Object.values(layout.countries) };
  const control = controlMap(
    viewport as unknown as HTMLElement,
    wrapper as unknown as HTMLElement,
    layout.size,
    { current: null },
    frame,
  );
  return { control, view: () => viewOf(wrapper.style.transform) };
}

describe("regionExtent", () => {
  const at = (id: string, region: string): Pick<Country, "id" | "region"> => ({ id, region });
  const layout = {
    countries: { a: { x: 100, y: 50 }, b: { x: 300, y: 250 }, c: { x: 900, y: 900 }, d: { x: 500, y: 400 } },
  } as unknown as MapLayout;
  const countries = [at("a", "r"), at("b", "r"), at("c", "s"), at("d", "t")];

  it("is the box around the region's country centres", () => {
    expect(regionExtent(layout, countries, "r")).toEqual({ x: 100, y: 50, w: 200, h: 200 });
  });

  it("is at least a marker's size, centred on its countries, for a region of one country", () => {
    expect(regionExtent(layout, countries, "t")).toEqual({
      x: 500 - MARKER.w / 2,
      y: 400 - MARKER.h / 2,
      w: MARKER.w,
      h: MARKER.h,
    });
  });

  it("is undefined for a region with no country drawn", () => {
    expect(regionExtent(layout, countries, "none")).toBeUndefined();
  });
});

describe("a badge's tap zooms into its region by framing its countries", () => {
  // The map area at 844x390 and at 1280x800 (fitTransform.test.ts and countryForms.e2e.ts measure the same).
  const areas = { "844x390": [744, 238], "1280x800": [1280, 580] } as const;
  for (const [name, [w, h]] of Object.entries(areas))
    it(`leaves the whole map for every region of the six-region map at ${name}, the Americas too`, () => {
      for (const region of sixMap.regions) {
        const { control, view } = mapOn(SIX_REGION_LAYOUT, w, h);
        control.whole();
        const whole = view().scale;
        const extent = regionExtent(SIX_REGION_LAYOUT, sixMap.countries, region.id)!;
        expect(control.frame(extent), region.id).toBe(true);
        expect(view().scale, region.id).toBeGreaterThan(whole);
        expect(control.isWhole(), region.id).toBe(false);
        // Every country of the region is on screen.
        for (const c of sixMap.countries.filter((c) => c.region === region.id)) {
          const p = SIX_REGION_LAYOUT.countries[c.id]!;
          const x = p.x * view().scale + view().x;
          const y = p.y * view().scale + view().y;
          expect(x >= 0 && x <= w && y >= 0 && y <= h, `${c.id} on screen`).toBe(true);
        }
      }
    });

  it("moves nothing, and says so, when the region's countries frame no closer than the whole map", () => {
    const { control, view } = mapOn(SIX_REGION_LAYOUT, 744, 238);
    control.whole();
    const before = view();
    expect(control.frame(markerExtent(SIX_REGION_LAYOUT))).toBe(false);
    expect(view()).toEqual(before);
    expect(control.isWhole()).toBe(true);
  });

  it("a badge's tap on the whole map zooms when it can; when it cannot, a glowing country is picked and any other shows its details", () => {
    const badgeOnWhole = { form: "badge", whole: true, keyboard: false } as const;
    const zooms = (): boolean => true;
    const cannot = (): boolean => false;
    expect(resolveTap({ ...badgeOnWhole, pick: "glow" }, zooms)).toBe("zoom");
    expect(resolveTap({ ...badgeOnWhole, pick: null }, zooms)).toBe("zoom");
    expect(resolveTap({ ...badgeOnWhole, pick: "glow" }, cannot)).toBe("pick");
    expect(resolveTap({ ...badgeOnWhole, pick: null }, cannot)).toBe("details");
  });

  it("tries no zoom for a tap that does not zoom", () => {
    const tried: string[] = [];
    const zoom = (): boolean => {
      tried.push("zoom");
      return true;
    };
    const cases: TapContext[] = [
      { form: "plaque", whole: true, keyboard: false, pick: "glow" },
      { form: "badge", whole: false, keyboard: false, pick: "glow" },
      { form: "badge", whole: true, keyboard: true, pick: "glow" },
      { form: "badge", whole: true, keyboard: false, pick: "dim" },
    ];
    expect(cases.map((c) => resolveTap(c, zoom))).toEqual(["pick", "pick", "pick", "details"]);
    expect(tried).toEqual([]);
  });
});
