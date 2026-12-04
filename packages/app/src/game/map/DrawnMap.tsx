// The drawn map (L2, #465): one wrapper the size of the layout, which mapControl.ts moves by a CSS transform.
// Inside it, on a real-geography map (L3, #479), the world picture and its tinted countries and borders
// (artLayer.tsx); then a drawing (hidden from readers) that shades each region, greyed when closed, and draws the
// lines between neighbours, from each home box to its countries, and from offset markers to their places; a button
// over each region zooms to it and holds its label and standings (RegionLabel.tsx, #773); and the markers sit on
// top. It reads only the frame's public part, through the engine's pure helpers (the closed regions, the
// battlegrounds and the region standings by way of the host, as the app's boundary allows). No hooks: ZoomableMap
// holds the refs and the zoom, so tests can render and walk it without a browser. When a decision asks for a country (L7, #487), the
// countries it lists glow and the rest dim (mapPicks.ts). Each marker holds its plaque and its badge, and the
// wrapper's `data-form` shows one (#772); a tapped country's details box sits after the markers. The home box of each
// side to move pulses in its colour, a steady state while the side has a pending decision (#771; turnCues.ts); the
// countries next to it never do.
import { SIDES } from "@terminal-dusk/engine";
import type { CountryId, PublicState, RegionId } from "@terminal-dusk/engine";
import { closedRegions } from "@terminal-dusk/host/first-deck";
import type { ReactNode, Ref } from "react";
import { SIDE_NAME } from "../../displayText.ts";
import { countryFacts } from "./countryFacts.ts";
import { neighbourPairs } from "./layout.ts";
import type { MapLayout, Point } from "./layout.ts";
import { Marker, placeOf } from "./Marker.tsx";
import type { MarkerHandlers } from "./Marker.tsx";
import { Leaders, TONES, Tints, WorldPicture } from "./artLayer.tsx";
import type { CountryFx } from "../movePlayer/countryBeat.ts";
import type { Beat } from "./pulse.ts";
import { RegionButtons } from "./RegionLabel.tsx";
import { pickState } from "./mapPicks.ts";
import { sidesToMove } from "../turnCues.ts";
import type { MapPicks } from "./mapPicks.ts";

export type DrawnMapProps = {
  pub: PublicState;
  layout: MapLayout;
  touched: ReadonlySet<CountryId>;
  /** The pulse's beat for the touched countries (pulse.ts); 0 when not given. */
  beat?: Beat | undefined;
  /** What the move playing now shows on its country (#887). */
  fx?: CountryFx | undefined;
  /** False: no home box pulses (a replay, #771). Left out, the side to move's does. */
  homePulse?: boolean | undefined;
  onRegion: (region: RegionId) => void;
  /** The countries the waiting decision lets you pick; left out, none glows. */
  picks?: MapPicks | undefined;
  /** What a click on a country does (ZoomableMap); left out, the markers have no buttons. */
  markers?: MarkerHandlers | undefined;
  /** A tapped country's details box (CountryDetails), drawn over the markers. */
  details?: ReactNode;
  viewportRef?: Ref<HTMLDivElement> | undefined;
  wrapperRef?: Ref<HTMLDivElement> | undefined;
};

function Line({ className, from, to, home }: Readonly<{ className: string; from: Point; to: Point; home?: string }>) {
  return <line className={className} data-home={home} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
}

/** The drawing under the markers: tints and borders, region areas, neighbour, home-box and leader lines. */
function Picture({ pub, layout }: Readonly<{ pub: PublicState; layout: MapLayout }>) {
  const map = pub.map!;
  const { w, h } = layout.size;
  const shut = closedRegions(pub);
  return (
    <svg className="dm-lines" aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      {layout.art !== undefined && <Tints art={layout.art} map={map} closed={shut} />}
      {map.regions.map((region, i) => {
        const r = layout.regions[region.id]!;
        const closed = shut.includes(region.id);
        return (
          <rect
            key={region.id}
            className="dm-area"
            data-region={region.id}
            data-closed={closed ? "true" : undefined}
            data-tone={i % TONES}
            x={r.x}
            y={r.y}
            width={r.w}
            height={r.h}
            rx={8}
          />
        );
      })}
      {neighbourPairs(map).map(([a, b]) => (
        <Line key={`${a}|${b}`} className="dm-link" from={layout.countries[a]!} to={layout.countries[b]!} />
      ))}
      {SIDES.flatMap((side) =>
        map.homeBox[side].map((c) => (
          <Line
            key={`${side}|${c}`}
            className="dm-home-link"
            home={side}
            from={layout.homes[side]}
            to={layout.countries[c]!}
          />
        )),
      )}
      <Leaders layout={layout} />
    </svg>
  );
}

/** The map in its wrapper, inside the map area that clips it; a frame with no map draws nothing here. */
export function DrawnMap({
  pub,
  layout,
  touched,
  beat = 0,
  fx,
  homePulse = true,
  onRegion,
  picks,
  markers,
  details,
  viewportRef,
  wrapperRef,
}: Readonly<DrawnMapProps>) {
  const { map } = pub;
  if (map === undefined) return null;
  const toMove = homePulse ? sidesToMove(pub) : [];
  return (
    <div className="dm-view" ref={viewportRef}>
      <div
        className="dm-world"
        data-art={layout.art === undefined ? undefined : "true"}
        style={{ width: layout.size.w, height: layout.size.h }}
        ref={wrapperRef}
      >
        {layout.art !== undefined && <WorldPicture art={layout.art} layout={layout} />}
        <Picture pub={pub} layout={layout} />
        <RegionButtons pub={pub} layout={layout} onRegion={onRegion} />
        <ul className="dm-homes" aria-label="Home boxes">
          {SIDES.map((side) => (
            <li
              key={side}
              className="dm-home"
              data-home={side}
              data-to-move={toMove.includes(side) ? "true" : undefined}
              style={placeOf(layout.homes[side])}
            >
              {`${SIDE_NAME[side]} home`}
            </li>
          ))}
        </ul>
        <ul className="dm-markers" aria-label="Countries">
          {map.countries.map((c) => (
            <Marker
              key={c.id}
              {...countryFacts(pub, layout, c)}
              touched={touched.has(c.id)}
              pulse={touched.has(c.id) ? beat : undefined}
              fx={fx?.country === c.id ? fx : undefined}
              pick={pickState(picks, c.id)}
              choice={picks?.choices.get(c.id)?.text}
              on={markers}
            />
          ))}
        </ul>
        {details}
      </div>
    </div>
  );
}
