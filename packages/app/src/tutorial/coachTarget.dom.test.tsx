// @vitest-environment happy-dom
// Where the tutorial coach finds a region on the drawn map (coachTarget.ts, #781): on a map with a picture (`layout.art`,
// the real six-region one) the region is the label button `.dm-region`, and there is no `.dm-area` rectangle to fall back
// on. Reverting the `.dm-region` selector must fail the first test.
import type { PublicState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { baseFrame, withMap } from "../game/test/mapFixture.ts";
import { DrawnMap } from "../game/map/DrawnMap.tsx";
import { layoutFor } from "../game/map/layoutFor.ts";
import type { MapLayout } from "../game/map/layout.ts";
import { findPiece } from "./coachTarget.ts";

const sixMap = sixRegionMapConfig().setup.map!;
const pub: PublicState = { ...withMap(baseFrame()).view.public, map: sixMap, era: sixMap.battlegrounds[0]!.era };
const region = sixMap.regions[0]!.id;

/** The drawn map in a page, with every element given a size (happy-dom lays nothing out, and findPiece skips what has none). */
function pageWith(layout: MapLayout): HTMLElement {
  const page = document.createElement("div");
  page.innerHTML = renderToString(<DrawnMap pub={pub} layout={layout} touched={new Set()} onRegion={() => {}} />);
  document.body.append(page);
  return page;
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 40, 20));
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("finding a region on the drawn map", () => {
  it("on a map with a picture, is the region's label button, and there is no rectangle to find", () => {
    const layout = layoutFor(sixMap);
    expect(layout.art).toBeDefined();
    const page = pageWith(layout);
    expect(page.querySelector(`.dm-area[data-region="${region}"]`)).toBeNull();
    const found = findPiece(page, { region });
    expect(found?.classList.contains("dm-region")).toBe(true);
    expect(found?.getAttribute("data-region")).toBe(region);
  });

  it("is nothing when the element takes no room on screen", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 0, 0));
    expect(findPiece(pageWith(layoutFor(sixMap)), { region })).toBeNull();
  });
});
