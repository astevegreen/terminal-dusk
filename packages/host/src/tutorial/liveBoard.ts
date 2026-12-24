// What the lighter tutorial's words read from the board (owner, 24 Dec 2026; docs/design/tutorial.md): the battleground
// the learner's points can win now, the regions Escalation has closed, and what Credibility still asks. Worked out from
// the learner's view with the engine's own helpers, never GameState (hard rule 2).
import { controller, credibilityRequired, isBattleground, isRegionClosed, placementCost } from "@terminal-dusk/engine";
import type { CountryId, Decision, PlayerView, PublicState, Side } from "@terminal-dusk/engine";
import { flatCostOf, oncePerCountryOf } from "../flatCost.ts";
import type { Frame } from "../types.ts";

/** One step of Escalation below the crisis at 6 (docs/design/map-and-points.md, "Escalation"). */
const LAST_BEFORE_CRISIS = 5;

/** `pub` with one more of `side`'s influence in `country`. */
function withOneMore(pub: PublicState, side: Side, country: CountryId): PublicState {
  const influence = (pub.influence ?? []).map((e) => (e.country === country ? { ...e, [side]: e[side] + 1 } : e));
  return { ...pub, influence };
}

/**
 * How much more influence gives `side` control of `country` with the points of `decision`, a placing; null when it
 * can't, or has it. Its card may place at a flat cost, or only once in each country.
 */
function needsToWin(pub: PublicState, side: Side, country: CountryId, decision: Decision): number | null {
  const { points } = decision.options as { points: number };
  const most = oncePerCountryOf(decision) ? 1 : Infinity;
  let now = pub;
  let left = points;
  for (let placed = 0; ; placed += 1) {
    if (controller(now, country) === side) return placed === 0 ? null : placed;
    const cost = placementCost(now, side, country, flatCostOf(decision));
    if (cost === null || cost > left || placed >= most) return null;
    left -= cost;
    now = withOneMore(now, side, country);
  }
}

/** A battleground the points in hand can win, and how much more influence that takes. */
export type InReach = { id: CountryId; name: string; needs: number };

/**
 * The battleground `side` can win with the points it is placing now: `preferred` when it can, else the first in map
 * order among the countries the play may place in; null when there is none, or `side` is not placing.
 */
export function inReach(frame: Frame, side: Side, preferred: CountryId): InReach | null {
  const { decision, view } = frame;
  if (decision?.kind !== "placeInfluence" || decision.side !== side) return null;
  const { countries } = decision.options as { countries: CountryId[] };
  const open = (view.public.map?.countries ?? []).filter(
    (c) => countries.includes(c.id) && isBattleground(view.public, c.id),
  );
  const won = open.flatMap((c) => {
    const needs = needsToWin(view.public, side, c.id, decision);
    return needs === null ? [] : [{ id: c.id, name: c.name, needs }];
  });
  return won.find((c) => c.id === preferred) ?? won[0] ?? null;
}

/** The names of the regions Escalation has closed, in the map's closing order. */
export function closedNames(view: PlayerView): string[] {
  const { map } = view.public;
  if (map === undefined) return [];
  return map.closingOrder
    .filter((id) => isRegionClosed(view.public, id))
    .map((id) => map.regions.find((r) => r.id === id)?.name ?? id);
}

/** Whether one more step of Escalation is a crisis. */
export const crisisNext = (view: PlayerView): boolean => view.public.escalation === LAST_BEFORE_CRISIS;

/** Whether the play `side` is asked for now is its last of the turn: LIO and SAE play in turn, SAE last. */
export function isLastPlay(view: PlayerView, side: Side): boolean {
  const { playsMade, playsPerTurn } = view.public;
  return playsMade === 2 * playsPerTurn - (side === "lio" ? 2 : 1);
}

/** The intervention points `side` still owes this turn; 0 once it has spent them, or in a game without Credibility. */
export function credibilityOwed(view: PlayerView, side: Side): number {
  const { map, credibility, credibilityTurn, escalation } = view.public;
  if (map?.credibility === undefined || credibility === undefined || escalation === undefined) return 0;
  const required = credibilityRequired(map.credibility, Math.max(credibilityTurn?.highest ?? 0, escalation));
  return Math.max(0, required - credibility[side]);
}
