// The map behind the home panel (#769): the six-region map's own picture, tinted countries and borders (artLayer.tsx),
// with no markers, names or standings, covering the screen edge to edge (home.css). Decoration only, so readers skip it;
// the picture's credit stays readable (world/SOURCES.md).
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import type { CSSProperties } from "react";
import { Tints, WorldPicture } from "../game/map/artLayer.tsx";
import { SIX_REGION_LAYOUT } from "../game/map/sixRegionLayout.ts";
import { WORLD_ART } from "../game/map/world/worldArt.ts";
import "../game/map/mapTheme.css";
import "../game/map/drawnMap.css";

/** The regions and countries the tints follow: the setup of the game on the six-region map, not a running game. */
const { map } = sixRegionMapConfig().setup;
const { w, h } = SIX_REGION_LAYOUT.size;
/** The picture's shape, width over height, for home.css to cover the screen with it. */
const SHAPE = { "--home-map-ratio": w / h } as CSSProperties;

export function HomeMap() {
  return (
    <>
      <div className="home-map" aria-hidden="true">
        <div className="home-world" style={SHAPE}>
          <WorldPicture art={WORLD_ART} layout={SIX_REGION_LAYOUT} />
          <svg className="dm-lines" viewBox={`0 0 ${w} ${h}`}>
            {map && <Tints art={WORLD_ART} map={map} closed={[]} />}
          </svg>
        </div>
      </div>
      <p className="home-credit">{WORLD_ART.credit}</p>
    </>
  );
}
