// One country's facts as the map shows them (#772): its names, region, influence, stability, controller and
// battleground mark. Read from the frame's public part through the engine's pure helpers (the battlegrounds by way
// of the host, as the app's boundary allows), for its marker and for its details box alike.
import { controller } from "@terminal-dusk/engine";
import type { Country, PublicState } from "@terminal-dusk/engine";
import { isBattleground } from "@terminal-dusk/host/first-deck";
import { influenceOf } from "../MapView.tsx";
import { shortName } from "./layout.ts";
import type { MapLayout } from "./layout.ts";

export type CountryFacts = {
  id: string;
  name: string;
  short: string;
  region: string;
  x: number;
  y: number;
  lio: number;
  sae: number;
  stability: number;
  /** "lio", "sae" or "none", from the engine's controller. */
  control: string;
  battleground: boolean;
};

/** The facts of `country`, a country of the frame's map, placed by `layout`. */
export function countryFacts(pub: PublicState, layout: MapLayout, country: Country): CountryFacts {
  const at = layout.countries[country.id] ?? { x: 0, y: 0 };
  const { lio, sae } = influenceOf(pub.influence, country);
  return {
    id: country.id,
    name: country.name,
    short: layout.short[country.id] ?? shortName(country.name),
    region: pub.map?.regions.find((r) => r.id === country.region)?.name ?? country.region,
    x: at.x,
    y: at.y,
    lio,
    sae,
    stability: country.stability,
    control: controller(pub, country.id) ?? "none",
    battleground: isBattleground(pub, country.id),
  };
}
