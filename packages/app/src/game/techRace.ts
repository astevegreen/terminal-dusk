// The tech race's words and numbers for the screen (#882; docs/design/tech-race.md), worked out from the frame's
// public state alone: the one shared marker (`pub.techRace.marker`, -steps at LIO's end through 0 at parity to +steps at
// SAE's end) and the map's named steps with their costs (`pub.map.techRace.steps`). Nothing here decides a rule: the
// side the marker favours holds its step and every step below it, as the design file says.
import type { PublicState, Side, TechPower, TechStep } from "@terminal-dusk/engine";
import { techStepPowersIn } from "@terminal-dusk/host";
import { SIDE_NAME } from "../displayText.ts";

/** What each tech race power gives its holder, in the design file's words (tech-race.md, "What each step gives"). Keyed
 *  by the power the engine applies, not by a step's name, and complete: a new power fails the type check until it has
 *  its line here. */
export const STEP_POWER: Readonly<Record<TechPower, string>> = {
  realign: "+1 to the side's total in each realignment it starts",
  intervene: "+1 to the result of each of the side's interventions",
  extraPlay: "One extra card play at the end of each turn; entering it raises Escalation by 1",
  quantum:
    "The rival picks its opening card first and this side sees it; at each era's end the score track moves 1 its way",
};

/** The tech race as the screen draws it: the marker, the steps from parity outwards, the draw that moves it, and each
 *  step's powers (the host's techStepPowersIn: by the step's place on the track, as the engine applies them). */
export type TechView = {
  marker: number;
  steps: readonly TechStep[];
  success: number;
  powers: readonly (readonly TechPower[])[];
};

/** The tech race of a frame's public state, with the marker at `marker` when given; null on a map without one. */
export function techViewOf(pub: PublicState, marker?: number): TechView | null {
  const track = pub.map?.techRace;
  if (track === undefined || pub.techRace === undefined) return null;
  const powers = techStepPowersIn(pub);
  return { marker: marker ?? pub.techRace.marker, steps: track.steps, success: track.success, powers };
}

/** What step number `step` (1 = the first from parity) gives its holder, one line a power: found by the step's place
 *  on the track, so a renamed step keeps its power. */
export const stepPowers = (view: TechView, step: number): string[] =>
  (view.powers[step - 1] ?? []).map((power) => STEP_POWER[power]);

/** The name of the step that gives the extra play, taken from the frame's track so a map that renames it shows the new
 *  name; undefined when no step gives it. */
export const extraPlayStep = (view: TechView): string | undefined =>
  view.steps[view.powers.findIndex((powers) => powers.includes("extraPlay"))]?.name;

/** The side the marker favours; null at parity. */
export const favoured = (marker: number): Side | null => {
  if (marker === 0) return null;
  return marker < 0 ? "lio" : "sae";
};

/** The side holding step number `step` (1 = the first from parity), or null when nobody does. */
export function holder(marker: number, step: number): Side | null {
  if (marker <= -step) return "lio";
  return marker >= step ? "sae" : null;
}

/** The names of the steps the favoured side holds, the first from parity first. */
export const heldNames = (view: TechView): string[] =>
  view.steps.filter((_, i) => holder(view.marker, i + 1) !== null).map((step) => step.name);

/** "Networks and Orbit, AI and Hypersonics"; one name alone; "" for none. */
export function joinNames(names: readonly string[]): string {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** A phone's label: "Tech LIO +1", the way the score track reads "SAE +7"; "Tech even" at parity. */
export function techShort(marker: number): string {
  const side = favoured(marker);
  return side === null ? "Tech even" : `Tech ${SIDE_NAME[side]} +${Math.abs(marker)}`;
}

/** A large screen's label: "LIO holds Networks and Orbit"; "Tech race even" at parity. */
export function techLong(view: TechView): string {
  const side = favoured(view.marker);
  return side === null ? "Tech race even" : `${SIDE_NAME[side]} holds ${joinNames(heldNames(view))}`;
}

/** The whole sentence for a screen reader and the button's name. */
export function techSentence(view: TechView): string {
  const side = favoured(view.marker);
  return side === null
    ? "Tech race: even, neither side holds a step"
    : `Tech race: ${SIDE_NAME[side]} is ${Math.abs(view.marker)} ahead and holds ${joinNames(heldNames(view))}`;
}

/** Who holds step number `step`, in words: "LIO holds it", or "nobody holds it". */
export function stepHolderText(marker: number, step: number): string {
  const side = holder(marker, step);
  return side === null ? "nobody holds it" : `${SIDE_NAME[side]} holds it`;
}
