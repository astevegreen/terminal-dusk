// The engine's rule numbers the AI reads but the engine does not export (docs/design/map-and-points.md, "Escalation";
// docs/design/tech-race.md, "What each step gives"), kept in one place so Easy's intervention odds and Medium's
// scoring and safety read the same ones. Reads only the public state.
import { techStepPowers } from "@terminal-dusk/engine";
import type { PublicState, Side, TechPower } from "@terminal-dusk/engine";

/** Escalation's top, where a raise is a crisis for the side that caused it (the engine's ESCALATION_MAX). */
export const ESCALATION_MAX = 6;

/** What the tech race's AI step adds to each intervention its holder makes (R26; the engine's intervening.ts). */
export const TECH_INTERVENE_BONUS = 1;

/** How many steps the tech race marker leans `side`'s way: negative when it leans the rival's; 0 with no tech race. */
export function techLean(pub: PublicState, side: Side): number {
  const marker = pub.techRace?.marker ?? 0;
  return side === "lio" ? 0 - marker : marker;
}

/**
 * Whether `side` holds `power` on the tech race: the side the marker leans towards holds its step and every step
 * below it, and the step that gives a power is found as the engine finds it (techStepPowers). False with no tech race.
 */
export function holdsTechPower(pub: PublicState, side: Side, power: TechPower): boolean {
  const track = pub.map?.techRace;
  if (pub.techRace === undefined || track === undefined) return false;
  const lean = techLean(pub, side);
  for (let step = 1; step <= lean; step++) if (techStepPowers(track, step).includes(power)) return true;
  return false;
}
