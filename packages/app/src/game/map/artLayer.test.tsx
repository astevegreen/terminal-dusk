// The world picture's layer (#878): the zoomable map adds the sharper tiles, and the home screen's backdrop, which has
// no zoom and sizes its picture by CSS, never does.
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeMap } from "../../home/HomeMap.tsx";
import { WorldPicture } from "./artLayer.tsx";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";
import { WORLD_ART } from "./world/worldArt.ts";

const count = (html: string): number => html.split("dm-sharp").length - 1;

describe("the world picture's sharper tiles", () => {
  it("are 8 under the zoomable map's picture", () => {
    expect(WORLD_ART.tiles).toHaveLength(8);
    expect(count(renderToString(<WorldPicture art={WORLD_ART} layout={SIX_REGION_LAYOUT} sharp />))).toBe(8);
  });

  it("are left out of the home screen's backdrop, where they would sit at pixel places", () => {
    expect(count(renderToString(<WorldPicture art={WORLD_ART} layout={SIX_REGION_LAYOUT} />))).toBe(0);
    expect(count(renderToString(<HomeMap />))).toBe(0);
  });
});
