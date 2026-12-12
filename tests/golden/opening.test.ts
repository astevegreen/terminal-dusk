// Golden replay of the opening (docs/design/map-and-points.md; #1073, #1097, #1139): the shipped base game on the
// six-region map, as the app starts it, from createGame through the bid, the bid winner's choice to place first or
// second and both sides' opening placements, up to turn 1's opening picks. LIO gives its last legal answer, SAE its
// first.
// Each step saves only what a spectator sees: its events and the turn. Never the answers, hidden cards or seed.
// Re-record it with `pnpm golden:update`, and only for an intended change to the opening's rules or the map's opening.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { apply, createGame, eventsFor, legalAnswers, seedHash, viewFor } from "@terminal-dusk/engine";
import type { GameEvent, GameState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";

const SEED = "golden-opening";
/** More answers than any opening needs: a bid that never ends fails instead of running on. */
const MAX_STEPS = 100;

/** What a spectator sees after one step. */
function seen(state: GameState, events: readonly GameEvent[]) {
  return { turn: viewFor(state, "spectator").public.turn, events: eventsFor(events, "spectator") };
}

/** Plays the opening, LIO giving its last legal answer and SAE its first, until turn 1's opening picks wait. */
function replay() {
  const { setup } = sixRegionMapConfig();
  const created = createGame(FIRST_DECK_RULESET, { ...setup, seedHash: seedHash(SEED) }, SEED);
  if (!created.ok) throw new Error(`createGame failed: ${created.error.code}`);
  let state = created.value.state;
  const steps = [seen(state, created.value.events)];
  while (!state.public.pending.some((d) => d.kind === "chooseCard")) {
    if (steps.length > MAX_STEPS) throw new Error(`the opening is still going after ${MAX_STEPS} answers`);
    const decision = state.public.pending[0];
    if (decision === undefined) throw new Error("the opening waits for no one");
    // LIO answers with its last legal answer, SAE with its first, so the two bids differ and the bid ends.
    const values = legalAnswers(FIRST_DECK_RULESET, state, decision.side);
    const value = decision.side === "lio" ? values.at(-1) : values[0];
    if (value === undefined) throw new Error(`no legal answer for ${decision.id}`);
    const next = apply(FIRST_DECK_RULESET, state, { decisionId: decision.id, side: decision.side, value });
    if (!next.ok) throw new Error(`answer refused: ${next.error.code}`);
    state = next.value.state;
    steps.push(seen(state, next.value.events));
  }
  return { steps, opening: state.public.opening ?? null };
}

describe("golden replay: the shipped opening on the six-region map", () => {
  it("bids, orders and places the opening exactly as recorded", () => {
    expect(replay()).toMatchSnapshot();
  });
  it("places the map's opening influence for each side, the order's first side first, then turn 1 begins", () => {
    const { steps, opening } = replay();
    const events = steps.flatMap((step) => step.events);
    const order = events.find((e) => e.kind === "openingOrderChosen");
    if (order?.kind !== "openingOrderChosen") throw new Error("no order chosen");
    const placed = events.flatMap((e) => (e.kind === "influencePlaced" ? [e.side] : []));
    const { influence } = sixRegionMapConfig().setup.map!.opening!;
    expect(placed).toHaveLength(2 * influence);
    expect(placed.slice(0, influence).every((side) => side === order.first)).toBe(true);
    expect(placed.slice(influence).every((side) => side !== order.first)).toBe(true);
    expect(opening).toBeNull();
    expect(steps.at(-1)?.turn).toBe(1);
  });
});
