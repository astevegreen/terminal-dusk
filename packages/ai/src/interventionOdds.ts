// The odds of an intervention (#1090; docs/design/map-and-points.md, "Points and actions" 2): the result is
// draw + points - 2 x stability, +1 while the side holds the tech race's AI step, and only a result of 1 or more moves
// influence. The draw comes from the side's own Contingency deck, whose numbers left are public, so the odds read
// only the view.
import { isBattleground, techStepPowers } from "@terminal-dusk/engine";
import type { CountryId, PlayerView, Side } from "@terminal-dusk/engine";

/** The numbers a Contingency deck holds when the view shows none left (the engine reshuffles before that). */
const FULL_DECK = [1, 2, 3, 4, 5, 6];

/** Escalation's top, where a raise is a crisis for the side that caused it (the engine's ESCALATION_MAX). */
const ESCALATION_MAX = 6;

/**
 * True when an intervention in `country` now would be its side's own crisis: the country is a battleground this era,
 * so the intervention raises Escalation by 1, and Escalation is one short of its top.
 */
export function causesOwnCrisis(view: PlayerView, country: CountryId): boolean {
  return isBattleground(view.public, country) && view.public.escalation === ESCALATION_MAX - 1;
}

/** 1 while `side` holds the tech race step whose power is +1 on its interventions, else 0. */
function techBonus(view: PlayerView, side: Side): number {
  const race = view.public.techRace;
  const track = view.public.map?.techRace;
  if (race === undefined || track === undefined) return 0;
  const lean = side === "lio" ? -race.marker : race.marker;
  for (let step = 1; step <= lean; step++) if (techStepPowers(track, step).includes("intervene")) return 1;
  return 0;
}

/**
 * The chance (0 to 1) that `side`'s intervention in `country` with `points` makes a result of 1 or more: the share of
 * the numbers left in its own Contingency deck that are high enough. 0 when no number left is.
 */
export function interventionChance(view: PlayerView, side: Side, country: CountryId, points: number): number {
  const stability = view.public.map?.countries.find((c) => c.id === country)?.stability ?? 0;
  const left = view.public.contingency?.[side].left ?? [];
  const deck = left.length > 0 ? left : FULL_DECK;
  const need = 1 - points + 2 * stability - techBonus(view, side);
  return deck.filter((n) => n >= need).length / deck.length;
}
