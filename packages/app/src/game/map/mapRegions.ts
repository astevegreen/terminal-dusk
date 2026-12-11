// Where the drawn map's regions and plaques lie, for the zooms ZoomableMap makes.
import type { CountryId, PublicState, RegionId } from "@terminal-dusk/engine";
import { regionExtent } from "./layout.ts";
import type { MapLayout, Rect } from "./layout.ts";
import type { MapControl } from "./mapControlTypes.ts";

/** `country`'s region and the box around its countries, which a badge's tap frames to zoom into it (#772). */
export function regionOf(
  layout: MapLayout | undefined,
  pub: PublicState,
  country: CountryId,
): { id: RegionId; rect: Rect } | undefined {
  const countries = pub.map?.countries ?? [];
  const id = countries.find((c) => c.id === country)?.region;
  if (id === undefined || layout === undefined) return undefined;
  const rect = regionExtent(layout, countries, id);
  return rect === undefined ? undefined : { id, rect };
}

/** A rectangle the size of a plaque on screen, in layout units at `scale`, centred on the country (to reveal it). */
export function plaqueRect(
  layout: MapLayout | undefined,
  ctl: MapControl | null,
  country: CountryId,
): Rect | undefined {
  const at = layout?.countries[country];
  const scale = ctl?.scale() ?? 0;
  if (at === undefined || ctl === null || scale <= 0) return undefined;
  const { w, h } = ctl.plaque();
  return { x: at.x - w / scale / 2, y: at.y - h / scale / 2, w: w / scale, h: h / scale };
}
