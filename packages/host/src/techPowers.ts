// What each tech race step gives its holder, for the screen (docs/design/tech-race.md, "What each step gives"; Decision
// (architect) on the tech step powers PR). Worked out from the public state alone through the engine's own
// `techStepPowers`, the steps its rules check, so a step's power follows its place on the track and never its name.
// The app words the powers; it works out no rule itself (hard rules 1 and 2).
import { techStepPowers } from "@terminal-dusk/engine";
import type { PublicState, TechPower } from "@terminal-dusk/engine";

/** The powers of each step of the map's tech race, the first from parity first; empty on a map without one. */
export function techStepPowersIn(pub: PublicState): TechPower[][] {
  const track = pub.map?.techRace;
  if (track === undefined) return [];
  return track.steps.map((_, i) => techStepPowers(track, i + 1));
}
