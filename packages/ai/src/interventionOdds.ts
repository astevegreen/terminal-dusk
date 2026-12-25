// The odds of an intervention (#1090; docs/design/map-and-points.md, "Points and actions" 2): the result is
// draw + points - 2 x stability, +1 while the side holds the tech race's AI step, and only a result of 1 or more moves
// influence. The draw comes from the side's own Contingency deck, whose numbers left are public, so the odds read
// only the view.
import { isBattleground } from "@terminal-dusk/engine";
import type { CountryId, PlayerView, PublicState, Side } from "@terminal-dusk/engine";
import { ESCALATION_MAX, TECH_INTERVENE_BONUS, holdsTechPower } from "./ruleNumbers.ts";

/** The numbers a Contingency deck holds when the view shows none left (the engine reshuffles before that). */
const FULL_DECK = [1, 2, 3, 4, 5, 6];

/**
 * True when an intervention in `country` now would be its side's own crisis: the country is a battleground this era,
 * so the intervention raises Escalation by 1, and Escalation is one short of its top.
 */
export function causesOwnCrisis(view: PlayerView, country: CountryId): boolean {
  return isBattleground(view.public, country) && view.public.escalation === ESCALATION_MAX - 1;
}

/** TECH_INTERVENE_BONUS while `side` holds the tech race step whose power is a bonus on its interventions, else 0. */
function techBonus(pub: PublicState, side: Side): number {
  return holdsTechPower(pub, side, "intervene") ? TECH_INTERVENE_BONUS : 0;
}

/**
 * The chance (0 to 1) that `side`'s intervention in `country` with `points` makes a result of 1 or more: the share of
 * the numbers left in its own Contingency deck that are high enough. 0 when no number left is.
 */
export function interventionChance(view: PlayerView, side: Side, country: CountryId, points: number): number {
  const { deck, known } = beforeDraw(view.public, side, country, points);
  return deck.filter((n) => n + known >= 1).length / deck.length;
}

/** The numbers `side`'s intervention in `country` may draw, and its result before the draw is added. */
function beforeDraw(pub: PublicState, side: Side, country: CountryId, points: number) {
  const stability = pub.map?.countries.find((c) => c.id === country)?.stability ?? 0;
  const left = pub.contingency?.[side].left ?? [];
  const deck = left.length > 0 ? left : FULL_DECK;
  return { deck, known: points - 2 * stability + techBonus(pub, side) };
}

/** The results `side`'s intervention in `country` with `points` can have, 0 for every one below 1, each with its chance. */
export function interventionResults(
  pub: PublicState,
  side: Side,
  country: CountryId,
  points: number,
): { result: number; chance: number }[] {
  const { deck, known } = beforeDraw(pub, side, country, points);
  const results = deck.map((n) => Math.max(0, n + known));
  return [...new Set(results)].map((result) => ({
    result,
    chance: results.filter((r) => r === result).length / results.length,
  }));
}
