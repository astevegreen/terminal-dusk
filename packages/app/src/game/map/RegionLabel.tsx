// The regions on the drawn map (#465; labels #773, standings since L8, #488): a see-through button over each region's
// area, which zooms to it, holding the region's label at its place (layout.ts, labelAt): its name, each side's level
// there now as pips (present, ahead, holds every battleground: docs/design/map-and-points.md, Scoring) with the points
// the region would give it if it scored now, and "closed" when Escalation has shut it. The standings come from the
// engine's pure helper regionStanding on the frame's public part (Decision 6, by way of the host as the app's boundary
// allows): no scoring rule is written here. A label keeps its size on screen and shows on the whole map only
// (regionLabels.css); zoomed in, the region header says the same in words. A map without scoring labels the names.
import { SIDES } from "@terminal-dusk/engine";
import type { PublicState, RegionId, RegionLevel, RegionStanding, Side } from "@terminal-dusk/engine";
import { closedRegions, regionStanding } from "@terminal-dusk/host/first-deck";
import { SIDE_NAME } from "../../displayText.ts";
import { TONES } from "./artLayer.tsx";
import { labelAt } from "./layout.ts";
import { askOpen } from "../openOne.ts";
import { byMouse, onClosed } from "./mapTaps.ts";
import type { MapLayout } from "./layout.ts";
import "./regionLabels.css";

type Standing = RegionStanding[Side];

/** How many pips each level shows. */
const PIPS: Record<RegionLevel, number> = { none: 0, present: 1, ahead: 2, all: 3 };

/** Each level in words. */
const LEVEL_SAID: Record<RegionLevel, string> = {
  none: "controls no country",
  present: "present",
  ahead: "ahead",
  all: "holds every battleground",
};

/** One side's standing as the region header says it, such as "LIO ahead, 6". */
export const standingWords = (side: Side, { level, points }: Standing): string =>
  `${SIDE_NAME[side]} ${LEVEL_SAID[level]}, ${points}`;

const said = (side: Side, { level, points }: Standing): string =>
  level === "none"
    ? `${SIDE_NAME[side]} ${points} points`
    : `${SIDE_NAME[side]} ${LEVEL_SAID[level]}, ${points} points`;

/** A region's standing read aloud, such as "Europe, if it scored now: LIO present, 2 points; SAE 0 points." */
export const standingLabel = (region: string, standing: RegionStanding): string =>
  `${region}, if it scored now: ${said("lio", standing.lio)}; ${said("sae", standing.sae)}.`;

/** Each region's standing now, by region id; none on a map without scoring. */
export function standingsOf(pub: PublicState): ReadonlyMap<RegionId, RegionStanding> {
  const amounts = pub.map?.scoring?.regions ?? [];
  return new Map(amounts.map((a) => [a.region, regionStanding(pub, a)]));
}

/** One side on a label: its name, a pip for each step of its level, and its points. */
function LabelSide({ side, standing }: Readonly<{ side: Side; standing: Standing }>) {
  return (
    <span className="dm-chip-side" data-side={side} data-level={standing.level}>
      {SIDE_NAME[side]}
      <span className="dm-pips">
        {Array.from({ length: PIPS[standing.level] }, (_, i) => (
          <span key={i} className="dm-pip" />
        ))}
      </span>
      <span className="dm-points">{standing.points}</span>
    </span>
  );
}

/** Each region's button and label, in the map's order, with its standing for a screen reader after it. */
export function RegionButtons({
  pub,
  layout,
  onRegion,
}: Readonly<{ pub: PublicState; layout: MapLayout; onRegion: (region: RegionId) => void }>) {
  const shut = closedRegions(pub);
  const standings = standingsOf(pub);
  return pub.map!.regions.map((region, i) => {
    const rect = layout.regions[region.id]!;
    const at = labelAt(layout, region.id);
    const closed = shut.includes(region.id);
    const standing = standings.get(region.id);
    const describedBy = standing === undefined ? undefined : `dm-standing-${region.id}`;
    return [
      <button
        key={region.id}
        type="button"
        className="dm-region"
        data-region={region.id}
        data-tone={i % TONES}
        data-closed={closed ? "true" : undefined}
        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
        aria-label={closed ? `${region.name} (closed)` : region.name}
        aria-describedby={describedBy}
        onClick={(event) => {
          // A tap on the word "closed" says why, by mouse too: a button cannot hold another, so the region's own hears it
          // for its label. The keyboard has the same panel on Escalation in the strip.
          if (onClosed(event)) {
            askOpen(document, "escalation");
            return;
          }
          // A mouse has its wheel to zoom with, so its click never zooms (#877); a finger or the keyboard does.
          if (!byMouse(event)) onRegion(region.id);
        }}
      >
        <span className="dm-label" style={{ left: at.x - rect.x, top: at.y - rect.y }}>
          <span className="dm-label-name">{layout.regionShort?.[region.id] ?? region.name}</span>
          {standing !== undefined && (
            <span className="dm-label-standing">
              {SIDES.map((side) => (
                <LabelSide key={side} side={side} standing={standing[side]} />
              ))}
            </span>
          )}
          {closed && <span className="dm-label-closed">closed</span>}
        </span>
      </button>,
      standing !== undefined && (
        <span key={`${region.id}-standing`} id={describedBy} hidden>
          {standingLabel(region.name, standing)}
        </span>
      ),
    ];
  });
}
