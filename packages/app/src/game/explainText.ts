// What the explain panels say (explain.tsx; docs/design/screen-layout.md, "Tap to explain"): one to
// three plain sentences on the score track, Escalation, Credibility and the number decks. The numbers come from the
// frame's public map, and
// the levels that close a region from the engine's own closedRegions, so the words follow the scenario on screen.
// Nothing here decides a rule: docs/design/map-and-points.md and contingency-deck.md are the source of truth.
import type { DeckId, PublicState } from "@terminal-dusk/engine";
import { closedRegions } from "@terminal-dusk/host/first-deck";
import { SIDE_NAME, regionNamer } from "../displayText.ts";

/** Escalation's top level: the crisis. */
export const ESCALATION_TOP = 6;

const steps = (count: number): string => `${count} step${count === 1 ? "" : "s"}`;

/** What the score track is: what moves it, what holds an era's scoring back, and how it wins the game. */
export function explainScore(pub: PublicState): string[] {
  const scoring = pub.map?.scoring;
  if (scoring === undefined) return [];
  const cap =
    scoring.maxMove === undefined ? "" : `; all of it together moves the marker ${steps(scoring.maxMove)} at most`;
  const tie = pub.map?.techRace === undefined ? "" : ", and the tech race breaks a tie";
  const movers =
    pub.map?.credibility === undefined
      ? "Some cards and a crisis"
      : "Some cards, a crisis and falling short of Credibility";
  return [
    `At each era's end, every region scores and moves the marker towards the side that scored more there${cap}.`,
    `${movers} can move it too.`,
    `A side that gets it to its own end, ${steps(scoring.track.end)} from the middle, wins at once; otherwise the side ahead after the last era wins${tie}.`,
  ];
}

/** "Europe closes at 3, the Americas at 4 and ... at 5": each region with the first level that closes it. */
function closingText(pub: PublicState): string {
  const levels = Array.from({ length: ESCALATION_TOP + 1 }, (_, i) => i);
  const name = regionNamer(pub);
  const parts = (pub.map?.closingOrder ?? []).map((id, i) => {
    const level = levels.find((escalation) => closedRegions({ ...pub, escalation }).includes(id));
    return `${name(id)}${i === 0 ? " closes" : ""} at ${level}`;
  });
  if (parts.length === 0) return "";
  return parts.length === 1 ? `: ${parts[0]}` : `: ${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** What Escalation is: what moves it, what it closes, and the crisis. */
export function explainEscalation(pub: PublicState): string[] {
  const others = pub.map?.techRace === undefined ? "cards" : "cards and the tech race";
  return [
    `How close the world is to a crisis: an intervention in a battleground raises it 1, each turn's end lowers it 1, and ${others} can move it too.`,
    `Nobody can intervene or realign in a closed region${closingText(pub)}.`,
    `At ${ESCALATION_TOP}, the side that caused the crisis loses steps on the score track.`,
  ];
}

/** What Credibility asks each turn, what falling short costs, and when nothing is owed. */
export function explainCredibility(pub: PublicState): string[] {
  const credibility = pub.map?.credibility;
  if (credibility === undefined) return [];
  const [first, ...rest] = credibility.bands.filter((band) => band.required > 0);
  const free = credibility.bands.find((band) => band.required === 0);
  if (first === undefined) return [];
  const later = rest.map((band) => `${band.required} once Escalation reaches ${band.from}`).join(", ");
  const lower = later === "" ? "" : ` (${later})`;
  const calm = free === undefined ? "" : `in a turn when Escalation reaches ${free.from}, or `;
  return [
    `Each turn, each side must spend at least ${first.required} points on interventions${lower}, or the other side gains ${steps(credibility.gap)} on the score track.`,
    `For example, nothing is owed ${calm}by a side with nowhere to intervene all turn.`,
  ];
}

/** What a number deck is for: a side's own, or the World deck. Short: its list has to fit a 568x320 screen. */
export function explainDeck(deck: DeckId): string {
  const use =
    deck === "world"
      ? "Used instead of a side's own deck when its rival plays its card."
      : `${SIDE_NAME[deck]} draws a number here, like rolling a die.`;
  return `${use} It is shuffled again at two cards left.`;
}
