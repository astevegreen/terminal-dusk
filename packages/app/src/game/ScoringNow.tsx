// The Details panel's "Scoring now" section (#1101): each region's standing if the era scored now, in words, so the
// swing coming at era scoring can be seen during play. The levels and points are the engine's regionStanding (by way
// of standingsOf, the same the map's labels and the region header read): nothing is worked out here. One era's
// scoring is capped by the track on the six-region map (#1112); each region's own points are shown, not the cap.
import type { PublicState } from "@terminal-dusk/engine";
import { closedRegions } from "@terminal-dusk/host/first-deck";
import { standingWords, standingsOf } from "./map/RegionLabel.tsx";
import { Region } from "./regions.tsx";

export type ScoringLine = { region: string; text: string };

/** One line per region, in the map's order: "LIO ahead, 6 · SAE present, 2", with "closed" last when it is. */
export function scoringNowLines(pub: PublicState): ScoringLine[] {
  const standings = standingsOf(pub);
  const shut = closedRegions(pub);
  return (pub.map?.regions ?? []).flatMap((region) => {
    const standing = standings.get(region.id);
    if (standing === undefined) return [];
    const parts = [standingWords("lio", standing.lio), standingWords("sae", standing.sae)];
    if (shut.includes(region.id)) parts.push("closed");
    return [{ region: region.name, text: parts.join(" · ") }];
  });
}

export function ScoringNow({ pub }: Readonly<{ pub: PublicState }>) {
  const lines = scoringNowLines(pub);
  if (lines.length === 0) return null;
  return (
    <Region id="scoring-now" title="Scoring now">
      <p>If the era scored now:</p>
      <ul>
        {lines.map((line) => (
          <li key={line.region}>
            <strong>{line.region}</strong> {line.text}
          </li>
        ))}
      </ul>
    </Region>
  );
}
