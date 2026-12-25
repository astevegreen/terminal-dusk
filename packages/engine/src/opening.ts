// The opening before turn 1 (docs/design/core-loop.md, "Before turn 1: the opening"; owner, 11 Dec 2026; #1073).
// Both sides secretly bid one card from their own Contingency deck (a simultaneous group: each bid waits in its
// side's private compartment until both are in). The higher number wins; both cards are set aside as drawn cards
// are, and a deck left with two cards reshuffles at once. A tie bids again. The winner then chooses whether it places
// first or second (one openingOrder decision, #1097). The side placing first places its opening influence in the open,
// one placeInfluence decision per influence, then the other places its own: 1 point per influence, only in the side's
// own list, control allowed, every point spent. Then turn 1 starts with the refill.
// The lists and the amount are the map's data (MapOpening); a map without them has no opening.
import { reshuffleIfLow, setAside } from "./contingency.ts";
import { newDecision, newGroup, newPlaceDecision } from "./decisions.ts";
import { addInfluence } from "./influence.ts";
import type { Budget, Closing } from "./stack.ts";
import { startTurn } from "./turn.ts";
import { otherSide, SIDES } from "./types.ts";
import type { CountryId, EngineError, GameEvent, GameState, Ruleset, Setup, SetupMap, Side } from "./types.ts";

const isWhole = (v: unknown, min: number): boolean => Number.isInteger(v) && (v as number) >= min;

/**
 * Why the map's opening is unusable, or null; a map without one is fine. The influence is a whole number, 1 or more;
 * each side has a list of at least one known country, none twice and none on both lists. The content schema
 * (mapOpening.ts) refuses the same.
 */
export function openingError(map: SetupMap): string | null {
  const opening: unknown = map.opening;
  if (opening === undefined) return null;
  if (typeof opening !== "object" || opening === null) return "The map's opening must be an object.";
  const { influence, countries } = opening as Record<string, unknown>;
  if (!isWhole(influence, 1)) return "The opening's influence must be a whole number, 1 or more.";
  if (typeof countries !== "object" || countries === null) return "The opening needs a list of countries per side.";
  const known = new Set(map.countries.map((c) => c.id));
  const seen = new Set<string>();
  for (const side of SIDES) {
    const list: unknown = (countries as Record<string, unknown>)[side];
    if (!Array.isArray(list) || list.length === 0) return `The opening's ${side} list must name at least one country.`;
    for (const id of list as unknown[]) {
      if (typeof id !== "string" || !known.has(id))
        return `The opening's ${side} list names unknown country ${String(id)}.`;
      if (seen.has(id)) return `The opening lists ${id} twice.`;
      seen.add(id);
    }
  }
  return null;
}

/**
 * Why the setup's Contingency decks (already checked) cannot hold the opening's bid, or null: with every LIO and SAE
 * card bearing one same number, every bid would tie for ever. A setup without an opening is fine.
 */
export function openingDecksError(setup: Setup): EngineError | null {
  if (setup.map?.opening === undefined) return null;
  if (new Set([...setup.contingency.lio, ...setup.contingency.sae]).size > 1) return null;
  const message = "With an opening, the LIO and SAE Contingency decks need two different numbers between them.";
  return { code: "invalidSetup", message };
}

/** The public state of a map's opening, copied fresh, or nothing when the map has none. */
export function openingState(map: SetupMap | undefined): Pick<GameState["public"], "opening"> {
  const opening = map?.opening;
  if (opening === undefined) return {};
  const { influence, countries } = opening;
  return { opening: { influence, countries: { lio: [...countries.lio], sae: [...countries.sae] } } };
}

/** Opens the bid: both sides' bidContingency decisions, one simultaneous group. Edits `state` in place. */
export function openBid(state: GameState): void {
  state.public.pending = newGroup(state.meta.seq, "bidContingency");
}

/**
 * Moves the opening on after the answer `closing`: the two bids revealed, the winner's order chosen, or one influence
 * placed. Edits `state` in place. Once the side placing second has placed its last influence, the opening ends and
 * turn 1 starts.
 */
export function openingAnswer(
  ruleset: Ruleset,
  state: GameState,
  closing: Closing,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  if (closing.who === "both") {
    const { lio, sae } = closing.values;
    if (lio.kind !== "bidContingency" || sae.kind !== "bidContingency") return invalid("The opening waits on a bid.");
    revealBids(state, lio.value, sae.value, events);
    return null;
  }
  const { who, value } = closing;
  if (value.kind === "openingOrder") {
    chooseOrder(state, who, value.place, events);
    return null;
  }
  if (value.kind !== "placeInfluence") return invalid("The opening waits on a placement.");
  return placeOne(ruleset, state, who, value.country, events, budget);
}

const invalid = (message: string): EngineError => ({ code: "invalidProgram", message });

/**
 * Both bids leave their decks, LIO's first, and are told together; then any deck left with two cards reshuffles,
 * LIO's first. A tie opens a new bid; otherwise the winner is asked whether it places first or second (#1097).
 */
function revealBids(state: GameState, lio: number, sae: number, events: GameEvent[]): void {
  setAside(state, "lio", lio);
  setAside(state, "sae", sae);
  let winner: Side | null = null;
  if (lio !== sae) winner = lio > sae ? "lio" : "sae";
  events.push({ kind: "openingBid", visibility: "public", lio, sae, winner });
  reshuffleIfLow(state, "lio", events);
  reshuffleIfLow(state, "sae", events);
  const opening = state.public.opening!;
  if (winner === null) {
    openBid(state);
    return;
  }
  opening.winner = winner;
  state.public.pending = [newDecision(state.meta.seq, winner, "openingOrder")];
}

/** The winner `side` places `place`: told to everyone, then the side placing first is asked for its first placement. */
function chooseOrder(state: GameState, side: Side, place: "first" | "second", events: GameEvent[]): void {
  const opening = state.public.opening!;
  const first = place === "first" ? side : otherSide(side);
  opening.first = first;
  events.push({ kind: "openingOrderChosen", visibility: "public", side, first });
  askPlacement(state, first, opening.influence);
}

/** Asks `side` to place one opening influence, with `points` left, in its own list. */
function askPlacement(state: GameState, side: Side, points: number): void {
  const countries = state.public.opening!.countries[side];
  state.public.pending = [newPlaceDecision(state.meta.seq, side, points, [...countries])];
}

/**
 * One opening influence goes to `country` for 1 point. With points left the same side places again; after the first
 * placer's last, the other side places; after its last, the opening ends and turn 1 starts (turn.ts, startTurn).
 */
function placeOne(
  ruleset: Ruleset,
  state: GameState,
  side: Side,
  country: CountryId,
  events: GameEvent[],
  budget: Budget,
): EngineError | null {
  const pub = state.public;
  const opening = pub.opening!;
  const decision = pub.pending[0];
  const points = decision !== undefined && "points" in decision.options ? decision.options.points : 0;
  const influence = addInfluence(state, side, country, 1).public.influence;
  if (influence !== undefined) pub.influence = influence;
  events.push({ kind: "influencePlaced", visibility: "public", side, country, cost: 1 });
  if (points > 1) {
    askPlacement(state, side, points - 1);
    return null;
  }
  if (side === opening.first) {
    askPlacement(state, otherSide(side), opening.influence);
    return null;
  }
  pub.pending = [];
  delete pub.opening;
  return startTurn(ruleset, state, events, budget);
}
