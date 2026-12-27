// The tech race's four steps as a list (#882; docs/design/tech-race.md): each with its cost, its power and who holds it.
// Shared by the small panel the strip's track opens (techTrack.tsx) and the Details drawer's Tech race section.
// Drawn from the frame's public state alone.
import type { PublicState } from "@terminal-dusk/engine";
import { Region } from "./regions.tsx";
import { stepHolderText, stepPowers, techViewOf } from "./techRace.ts";
import type { TechView } from "./techRace.ts";

/** One line for each step, the first from parity first: "1. Networks and Orbit, cost 1: LIO holds it", then its power. */
export function TechSteps({ view, powers = true }: Readonly<{ view: TechView; powers?: boolean }>) {
  return (
    <ol className="tech-steps">
      {view.steps.map((step, i) => (
        <li key={step.name} className="tech-step" data-step={i + 1}>
          <span className="tech-step-head">{`${i + 1}. ${step.name}, cost ${step.cost}: ${stepHolderText(view.marker, i + 1)}`}</span>
          {powers &&
            stepPowers(view, i + 1).map((power) => (
              <span key={power} className="tech-step-power">
                {power}
              </span>
            ))}
        </li>
      ))}
    </ol>
  );
}

/** The Details drawer's Tech race section: the steps with their costs and holders (the powers are one tap away, on the
 *  strip's track, so the drawer keeps its room). Nothing on a map without a tech race. */
export function TechRaceDetails({ pub }: Readonly<{ pub: PublicState }>) {
  const view = techViewOf(pub);
  if (view === null) return null;
  return (
    <Region id="tech-race-details" title="Tech race" className="game-tech-details" headed>
      <TechSteps view={view} powers={false} />
    </Region>
  );
}
