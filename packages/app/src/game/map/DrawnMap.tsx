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
import { SIDE_HOME_NAME, SIDE_NAME } from "../../displayText.ts";
import { MARK } from "../sideEmblem.tsx";
import { clearPoint, pointAt } from "./linkLight.ts";
import "./homeBoxes.css";
import { countryFacts } from "./countryFacts.ts";
import { neighbourPairs } from "./layout.ts";
import type { MapLayout, Point } from "./layout.ts";
import { Marker, placeOf } from "./Marker.tsx";
import type { MarkerHandlers } from "./Marker.tsx";
import { Leaders, TONES, Tints, WorldPicture } from "./artLayer.tsx";
import type { CountryFx } from "../movePlayer/countryBeat.ts";
import type { Beat } from "./pulse.ts";
import { RegionButtons } from "./RegionLabel.tsx";
import { inTabOrder } from "./markerOrder.ts";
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
  /** The country whose details box is open: its neighbour lines show brighter (#880). */
  pointed?: CountryId | undefined;
  viewportRef?: Ref<HTMLDivElement> | undefined;
  wrapperRef?: Ref<HTMLDivElement> | undefined;
};

type LineProps = Readonly<{
  className: string;
  from: Point;
  to: Point;
  home?: string;
  /** The two countries a neighbour line joins, so the one pointed at can brighten it (linkLight.ts). */
  ends?: readonly [string, string];
  lit?: boolean;
}>;

function Line({ className, from, to, home, ends, lit }: LineProps) {
  return (
    <line
      className={className}
      data-home={home}
      data-a={ends?.[0]}
      data-b={ends?.[1]}
      data-lit={lit === true ? "true" : undefined}
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
    />
  );
}

/**
 * The drawing under the markers: tints and borders on a map with a picture, else a shaded area per region (a map with
 * a picture has no region rectangles, #880), then neighbour, home-box and leader lines. A neighbour line is lit when
 * either end is in `lit`.
 */
function Picture({ pub, layout, lit }: Readonly<{ pub: PublicState; layout: MapLayout; lit: ReadonlySet<CountryId> }>) {
  const map = pub.map!;
  const { w, h } = layout.size;
  const shut = closedRegions(pub);
  return (
    <svg className="dm-lines" aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      {layout.art !== undefined && <Tints art={layout.art} map={map} closed={shut} />}
      {layout.art === undefined &&
        map.regions.map((region, i) => {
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
        <Line
          key={`${a}|${b}`}
          className="dm-link"
          from={layout.countries[a]!}
          to={layout.countries[b]!}
          ends={[a, b]}
          lit={lit.has(a) || lit.has(b)}
        />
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
  pointed,
  viewportRef,
  wrapperRef,
}: Readonly<DrawnMapProps>) {
  const { map } = pub;
  if (map === undefined) return null;
  const toMove = homePulse ? sidesToMove(pub) : [];
  // The countries whose neighbour lines brighten: the one tapped and the ones offered in a decision (#880); the
  // mouse's own are marked on the drawing (linkLight.ts). A country the latest move touched is not lit for that.
  const lit = new Set<CountryId>();
  if (pointed !== undefined) lit.add(pointed);
  for (const c of map.countries) if (pickState(picks, c.id) === "glow") lit.add(c.id);
  return (
    <div className="dm-view" ref={viewportRef} onPointerCancel={clearPoint} onLostPointerCapture={clearPoint}>
      <div
        className="dm-world"
        data-art={layout.art === undefined ? undefined : "true"}
        style={{ width: layout.size.w, height: layout.size.h }}
        ref={wrapperRef}
      >
        {layout.art !== undefined && <WorldPicture art={layout.art} layout={layout} sharp />}
        <Picture pub={pub} layout={layout} lit={lit} />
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
              <span className="dm-sr">{`${SIDE_NAME[side]} home`}</span>
              <svg className="dm-home-emblem" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                <circle className="dm-home-emblem-disc" cx="16" cy="16" r="15" />
                <path className="dm-home-emblem-mark" d={MARK[side]} fillRule="evenodd" />
              </svg>
              <span className="dm-home-words" aria-hidden="true">
                <span className="dm-home-tag">Home</span>
                <span className="dm-home-name">{SIDE_HOME_NAME[side]}</span>
              </span>
            </li>
          ))}
        </ul>
        {/* The pointer over a marker brightens its neighbour lines (linkLight.ts); a list needs no key handler here. */}
        <ul
          className="dm-markers"
          aria-label="Countries"
          onPointerOver={(e) => pointAt(e, true)}
          onPointerOut={(e) => pointAt(e, false)}
        >
          {inTabOrder(map.countries, picks).map((c) => (
            <Marker
              key={c.id}
              {...countryFacts(pub, layout, c)}
              touched={touched.has(c.id)}
              pulse={touched.has(c.id) ? beat : undefined}
              fx={fx?.country === c.id ? fx : undefined}
              pick={pickState(picks, c.id)}
              choice={picks?.choices.get(c.id)?.text}
              why={picks?.choices.get(c.id)?.why}
              mark={picks?.choices.get(c.id)?.note?.mark}
              says={picks?.choices.get(c.id)?.note?.says}
              crisis={picks?.choices.get(c.id)?.note?.crisis}
              on={markers}
            />
          ))}
        </ul>
        {details}
      </div>
    </div>
  );
}
