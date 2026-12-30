// The map (docs/architecture.md, Decision 6). Zoomed out: one badge per country, grouped by region, each
// showing the country's net influence in its controller's colour, under a button per region that zooms in.
// Zoomed into a region: that region's countries as full boxes with stability and both sides' influence. It reads
// only the frame's public map and influence; who controls a country comes from the engine's `controller`. Both
// views start with the two home boxes, which are not countries and cannot be tapped (A14, #439).
// No hooks: the zoom comes in as props (ZoomableMap.tsx holds it), so tests can walk it without a browser.
import { SIDES, controller } from "@terminal-dusk/engine";
import type { Country, GameMap, InfluenceEntry, PublicState, Region, RegionId } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../displayText.ts";
import { pickState } from "./map/mapPicks.ts";
import type { MapPicks } from "./map/mapPicks.ts";

/** The tap-target size used across the app (App.tsx): at least 44 by 44 CSS px. */
const TAP = { minHeight: 44, minWidth: 44 } as const;

export type Zoom = RegionId | null;
export type OnZoom = (zoom: Zoom) => void;

/** A country's influence, looked up by its id; a country with no entry has 0 for both sides. */
export function influenceOf(influence: InfluenceEntry[] | undefined, country: Country): { lio: number; sae: number } {
  const entry = influence?.find((e) => e.country === country.id);
  return { lio: entry?.lio ?? 0, sae: entry?.sae ?? 0 };
}

/** The larger side's influence minus the smaller's; 0 when they are equal. */
export function netInfluence(influence: InfluenceEntry[] | undefined, country: Country): number {
  const { lio, sae } = influenceOf(influence, country);
  return Math.abs(lio - sae);
}

/** The zoom to draw: the asked-for region when the map has it, otherwise null (the whole map). */
export function shownZoom(map: GameMap | undefined, zoom: Zoom): Zoom {
  if (zoom === null || map === undefined) return null;
  return map.regions.some((r) => r.id === zoom) ? zoom : null;
}

const controlOf = (pub: PublicState, country: Country): string => controller(pub, country.id) ?? "none";
const countriesIn = (map: GameMap, region: Region): Country[] => map.countries.filter((c) => c.region === region.id);

/**
 * A country you may pick now (L7, #487): a button named after the choice, which answers at once. One that cannot be
 * taken stays focusable, marked `aria-disabled`, sends nothing, and says why under its name when there is a reason
 * (#916); it is no Tab stop, so Tab walks the picks alone, and a screen reader reads it in its row. While the picks are
 * paused every one is marked and sends nothing, but stays a Tab stop, so the keyboard keeps its place.
 */
function PickButton({ picks, country }: Readonly<{ picks: MapPicks | undefined; country: Country }>) {
  const choice = picks?.choices.get(country.id);
  if (picks === undefined || choice === undefined) return null;
  const why = choice.why;
  const off = choice.disabled === true;
  const paused = picks.paused === true;
  return (
    <button
      type="button"
      className="map-pick"
      style={TAP}
      data-choice={choice.text}
      tabIndex={off ? -1 : undefined}
      disabled={off && why === undefined && !paused}
      aria-disabled={paused || (off && why !== undefined) ? true : undefined}
      title={why ?? choice.note?.says}
      onClick={() => {
        if (!off && !paused) picks.answer(choice);
      }}
    >
      {choice.text}
      {why !== undefined && <span className="map-pick-why">{why}</span>}
      {why === undefined && choice.note !== undefined && <span className="map-pick-why">{choice.note.says}</span>}
    </button>
  );
}

type CountryProps = { pub: PublicState; country: Country; picks: MapPicks | undefined };

function Badge({ pub, country, picks }: Readonly<CountryProps>) {
  return (
    <li
      className="map-badge"
      data-country={country.id}
      data-control={controlOf(pub, country)}
      data-pick={pickState(picks, country.id) ?? undefined}
      title={country.name}
    >
      <span className="map-badge-name">{country.name}</span>{" "}
      <span className="map-badge-net">{netInfluence(pub.influence, country)}</span>
      <PickButton picks={picks} country={country} />
    </li>
  );
}

type RegionProps = { pub: PublicState; map: GameMap; region: Region; onZoom: OnZoom; picks: MapPicks | undefined };

function RegionGroup({ pub, map, region, onZoom, picks }: Readonly<RegionProps>) {
  const headingId = `map-region-${region.id}`;
  return (
    <div className="map-region" data-region={region.id}>
      <h3 id={headingId}>
        <button type="button" style={TAP} onClick={() => onZoom(region.id)}>
          {region.name}
        </button>
      </h3>
      <ul aria-labelledby={headingId}>
        {countriesIn(map, region).map((c) => (
          <Badge key={c.id} pub={pub} country={c} picks={picks} />
        ))}
      </ul>
    </div>
  );
}

/** One labelled number in a country box. */
function Stat({ label, value }: Readonly<{ label: string; value: number }>) {
  return (
    <span className="map-box-stat">
      {`${label} `}
      <b>{value}</b>
    </span>
  );
}

/** The two home boxes, one per side, in its colour. Home boxes are not countries: no influence, no stability. */
function HomeBoxes() {
  return (
    <ul className="map-homes" aria-label="Home boxes">
      {SIDES.map((side) => (
        <li key={side} className="map-home" data-home={side}>
          {`${SIDE_NAME[side]} home box`}
        </li>
      ))}
    </ul>
  );
}

function CountryBox({ pub, map, country, picks }: Readonly<CountryProps & { map: GameMap }>) {
  const { lio, sae } = influenceOf(pub.influence, country);
  return (
    <li
      className="map-box"
      data-country={country.id}
      data-control={controlOf(pub, country)}
      data-pick={pickState(picks, country.id) ?? undefined}
      style={TAP}
    >
      <span className="map-box-name">{country.name}</span>
      <Stat label="Stability" value={country.stability} />
      <Stat label="LIO" value={lio} />
      <Stat label="SAE" value={sae} />
      {SIDES.filter((side) => map.homeBox[side].includes(country.id)).map((side) => (
        <span key={side} className="map-box-home">{`Next to ${SIDE_NAME[side]} home`}</span>
      ))}
      <PickButton picks={picks} country={country} />
    </li>
  );
}

function ZoomedRegion({ pub, map, region, onZoom, picks }: Readonly<RegionProps>) {
  const headingId = `map-region-${region.id}`;
  return (
    <div className="map-region map-zoomed" data-region={region.id}>
      <button type="button" style={TAP} onClick={() => onZoom(null)}>
        Whole map
      </button>
      <HomeBoxes />
      <h3 id={headingId}>{region.name}</h3>
      <ul aria-labelledby={headingId}>
        {countriesIn(map, region).map((c) => (
          <CountryBox key={c.id} pub={pub} map={map} country={c} picks={picks} />
        ))}
      </ul>
    </div>
  );
}

/**
 * The map at the given zoom, under the home boxes: the whole map's badges region by region in the map's order, or
 * one region's boxes. A zoom naming a region the map lacks draws the whole map. No map: a line saying so, and no zoom.
 * With `picks` (L7, #487), each country you may pick has a button that answers.
 */
export function MapView({
  pub,
  zoom,
  onZoom,
  picks,
}: Readonly<{ pub: PublicState; zoom: Zoom; onZoom: OnZoom; picks?: MapPicks | undefined }>) {
  const { map } = pub;
  if (map === undefined) return <p>No map in this game</p>;
  const shown = shownZoom(map, zoom);
  const zoomed = map.regions.find((r) => r.id === shown);
  if (zoomed) return <ZoomedRegion pub={pub} map={map} region={zoomed} onZoom={onZoom} picks={picks} />;
  return (
    <>
      <HomeBoxes />
      {map.regions.map((region) => (
        <RegionGroup key={region.id} pub={pub} map={map} region={region} onZoom={onZoom} picks={picks} />
      ))}
    </>
  );
}
