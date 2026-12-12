// @vitest-environment happy-dom
// The world picture arrives after the first screen (#1149): its own chunk, off the first download. Until then the
// map's background shows and nothing is drawn; once it arrives the picture is drawn at the layout's size, as a data
// URL, so it needs no network after that (the offline tutorial, #642). If it never arrives, nothing else changes.
import { describe, expect, it } from "vitest";
import { settle, testScreen } from "../../test/screen.ts";
import { WorldPicture } from "./artLayer.tsx";
import { SIX_REGION_LAYOUT } from "./sixRegionLayout.ts";
import { WORLD_ART } from "./world/worldArt.ts";
import type { WorldArt } from "./layout.ts";

describe("the world picture's arrival", () => {
  const { screen, render } = testScreen();

  it("is not in the first script: the art holds a promise, and no picture yet", () => {
    expect(WORLD_ART.picture).toBeUndefined();
    expect(WORLD_ART.pictureLoading).toBeInstanceOf(Promise);
  });

  it("is a data URL, drawn at the layout's size once it has arrived", async () => {
    await render(<WorldPicture art={WORLD_ART} layout={SIX_REGION_LAYOUT} />);
    const url = await WORLD_ART.pictureLoading;
    expect(url).toMatch(/^data:image\/webp;base64,/);
    await settle();
    const img = screen.querySelector("img.dm-picture");
    expect(img?.getAttribute("src")).toBe(url);
    expect(img?.getAttribute("width")).toBe(String(SIX_REGION_LAYOUT.size.w));
  });

  it("has a hidden box without a file while it is on its way, and stays so if it never comes", async () => {
    const never: WorldArt = { ...WORLD_ART, pictureLoading: new Promise(() => {}) };
    await render(<WorldPicture art={never} layout={SIX_REGION_LAYOUT} />);
    await settle();
    expect(screen.querySelector("img.dm-picture")?.hasAttribute("src")).toBe(false);
    const failed: WorldArt = { ...WORLD_ART, pictureLoading: Promise.reject(new Error("offline")) };
    await render(<WorldPicture art={failed} layout={SIX_REGION_LAYOUT} />);
    await settle();
    expect(screen.querySelector("img.dm-picture")?.hasAttribute("src")).toBe(false);
  });
});
