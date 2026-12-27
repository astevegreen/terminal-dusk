// @vitest-environment happy-dom
// The region header's live line (follow-up from #797): flipping which region's words are visible is not announced by a
// screen reader, so showInHeader also writes the shown words into a visually hidden live line.
import type { InfluenceEntry, PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { testScreen } from "../../test/screen.ts";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { layoutFor } from "./layoutFor.ts";
import { RegionHeader, showInHeader } from "./RegionHeader.tsx";

const { screen, render } = testScreen();
const sixMap = sixRegionMapConfig().setup.map!;
const influence: InfluenceEntry[] = [
  { country: "italy", lio: 3, sae: 0 },
  { country: "poland", lio: 3, sae: 0 },
];
const pub: PublicState = {
  ...withMap(baseFrame()).view.public,
  map: sixMap,
  era: sixMap.battlegrounds[0]!.era,
  influence,
};

describe("the region header's live line", () => {
  it("says the region it changes to, with its standing, and follows each change", async () => {
    await render(<RegionHeader pub={pub} layout={layoutFor(sixMap)} onStep={() => {}} />);
    const nav = screen.querySelector<HTMLElement>("nav.dm-header")!;
    const live = nav.querySelector(".dm-head-live")!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent).toBe("");
    showInHeader(nav, "europe");
    expect(live.textContent).toBe("Europe. LIO ahead, 6 · SAE controls no country, 0");
    showInHeader(nav, "americas");
    expect(live.textContent).toMatch(/^The Americas/);
    expect(live.textContent).not.toContain("Europe");
    expect(nav.querySelectorAll("[data-current]")).toHaveLength(1);
  });

  it("is the only live part, so the visible words are not announced twice", async () => {
    await render(<RegionHeader pub={pub} layout={layoutFor(sixMap)} onStep={() => {}} />);
    expect(screen.querySelectorAll("[aria-live]")).toHaveLength(1);
  });
});
