// The Map area's contents (L2, #465): a Map/List toggle (with the picture's credit on a real-geography map, L3,
// #479), then the drawn map with its region header (#773) or the List, which is MapView as it was before the drawn
// map. No hooks: ZoomableMap holds the mode, the List's zoom and the drawn map's refs, and passes them in, so tests
// render and walk this without a browser.
import type { CountryId, PublicState, RegionId } from "@terminal-dusk/engine";
import type { ReactNode, Ref } from "react";
import { MapView, shownZoom } from "../MapView.tsx";
import type { OnZoom, Zoom } from "../MapView.tsx";
import { DrawnMap } from "./DrawnMap.tsx";
import type { MapLayout } from "./layout.ts";
import { layoutFor } from "./layoutFor.ts";
import type { MapPicks } from "./mapPicks.ts";
import type { MarkerHandlers } from "./Marker.tsx";
import type { CountryFx } from "../movePlayer/countryBeat.ts";
import type { Beat } from "./pulse.ts";
import { RegionHeader } from "./RegionHeader.tsx";

export type MapMode = "map" | "list";

export type PanelHandlers = {
  /** Show the drawn map or the List. */
  mode: (mode: MapMode) => void;
  /** The List's zoom, as MapView asks for it. */
  zoom: OnZoom;
  /** Zoom the drawn map to a region. */
  region: (region: RegionId) => void;
  /** Show the whole drawn map. */
  whole: () => void;
  /** Zoom the drawn map to the next region (1) or the one before (-1), from the region header's arrows (#773). */
  step: (by: 1 | -1) => void;
};

export type PanelProps = {
  pub: PublicState;
  touched: ReadonlySet<CountryId>;
  /** The pulse's beat for the touched countries (pulse.ts); 0 when not given. */
  beat?: Beat | undefined;
  /** What the move playing now shows on its country (#887). */
  fx?: CountryFx | undefined;
  /** False: no home box pulses (DrawnMap). */
  homePulse?: boolean | undefined;
  mode: MapMode;
  zoom: Zoom;
  on: PanelHandlers;
  /** The drawing for this map; layoutFor's when not given. */
  layout?: MapLayout | undefined;
  /** The countries the waiting decision lets you pick (L7, #487), in both views; left out, none. */
  picks?: MapPicks | undefined;
  /** What a click on a country of the drawn map does (#772). */
  markers?: MarkerHandlers | undefined;
  /** A tapped country's details box, drawn on the map. */
  details?: ReactNode;
  /** The country whose details box is open (DrawnMap draws its neighbour lines brighter). */
  pointed?: CountryId | undefined;
  viewportRef?: Ref<HTMLDivElement> | undefined;
  wrapperRef?: Ref<HTMLDivElement> | undefined;
  /** The region header, which ZoomableMap measures and tells which region to show (#773). */
  headerRef?: Ref<HTMLElement> | undefined;
};

function Toggle({ mode, on, credit }: Readonly<Pick<PanelProps, "mode" | "on"> & { credit: string | undefined }>) {
  return (
    <div className="dm-tools" role="toolbar" aria-label="Map view">
      <button type="button" aria-pressed={mode === "map"} onClick={() => on.mode("map")}>
        Map
      </button>
      <button type="button" aria-pressed={mode === "list"} onClick={() => on.mode("list")}>
        List
      </button>
      {mode === "map" && (
        <button type="button" onClick={() => on.whole()}>
          Whole map
        </button>
      )}
      {mode === "map" && credit !== undefined && <span className="dm-credit">{credit}</span>}
    </div>
  );
}

export function MapPanel({
  pub,
  touched,
  beat,
  fx,
  homePulse,
  mode,
  zoom,
  on,
  layout,
  picks,
  markers,
  details,
  pointed,
  viewportRef,
  wrapperRef,
  headerRef,
}: Readonly<PanelProps>) {
  const { map } = pub;
  if (map === undefined) return <p>No map in this game</p>;
  const drawing = layout ?? layoutFor(map);
  return (
    <div className="dm" data-mode={mode}>
      <Toggle mode={mode} on={on} credit={drawing.art?.credit} />
      {mode === "map" && <RegionHeader pub={pub} layout={drawing} onStep={on.step} headerRef={headerRef} />}
      {mode === "map" ? (
        <DrawnMap
          pub={pub}
          layout={drawing}
          touched={touched}
          beat={beat}
          fx={fx}
          homePulse={homePulse}
          onRegion={on.region}
          picks={picks}
          markers={markers}
          details={details}
          pointed={pointed}
          viewportRef={viewportRef}
          wrapperRef={wrapperRef}
        />
      ) : (
        <MapView pub={pub} zoom={shownZoom(map, zoom)} onZoom={on.zoom} picks={picks} />
      )}
    </div>
  );
}
