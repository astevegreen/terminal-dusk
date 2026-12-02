// Shared setup of the realign tests (realign.test.ts and realign.attempts.test.ts): a map game at LIO's first play
// with chosen influence and Contingency draws, and the answers and event filters they use.
import { applied, playAnswers, ruleset, startGame, startWith } from "./game.ts";
import type { AnswerValue, CountryId, GameEvent, GameState, PointsAction, Step } from "../index.ts";
import { mapSetup } from "./map.ts";
import { mapGame } from "./mapGame.ts";

export type Counts = Record<CountryId, { lio?: number; sae?: number }>;

export const deckOf = (n: number): number[] => [n, n, n, n, n, n];

/**
 * A map game at LIO's first play where every LIO Contingency card is `lio` and every SAE card `sae`, with
 * influence set from `counts` (0 where none is given), or the map's start.
 */
const DEFAULT_DRAWS = { lio: 3, sae: 3 };
export function game(draws?: { lio: number; sae: number }, counts?: Counts, rs = ruleset): GameState {
  const { lio, sae } = draws ?? DEFAULT_DRAWS;
  const setup = { ...mapSetup(), contingency: { lio: deckOf(lio), sae: deckOf(sae), world: deckOf(1) } };
  const state = playAnswers(startGame(2, 1, rs, setup), 2, rs);
  // The influence comes from mapGame: the same map, so the same countries in the same order.
  return counts === undefined
    ? state
    : { ...state, public: { ...state.public, influence: mapGame(counts).public.influence! } };
}

/** `state` at Escalation 5, where every region is closed to interventions and realignments. */
export const allClosed = (state: GameState): GameState => ({ ...state, public: { ...state.public, escalation: 5 } });

/** The answer `value` to the decision `state` has open. */
export function answer(state: GameState, value: AnswerValue) {
  const d = state.public.pending[0];
  if (d === undefined) throw new Error("nothing pending");
  return { decisionId: d.id, side: d.side, value };
}

export const realignIn = (state: GameState, country: CountryId | null) => answer(state, { kind: "realign", country });
export const pick = (state: GameState, action: Exclude<PointsAction, "intervene">) =>
  answer(state, { kind: "chooseAction", action });

/** startWith `steps` on `state`, then "realign" picked on the action menu if it is offered. */
export function realigning(steps: Step[], state: GameState): { state: GameState; events: GameEvent[] } {
  const started = startWith(steps, ruleset, state);
  if (started.state.public.pending[0]?.kind !== "chooseAction") return started;
  const next = applied(started.state, pick(started.state, "realign"));
  return { state: next.state, events: [...started.events, ...next.events] };
}

export const realignedEvents = (events: readonly GameEvent[]) => events.filter((e) => e.kind === "realigned");
export const drawnDecks = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.kind === "contingencyDrawn" ? [e.deck] : []));

// Delta, stability 2: LIO 1, SAE 2. LIO controls charlie (3, stability 3) and SAE echo (1, stability 1).
// LIO's bonus: charlie (adjacent, controlled) 1. SAE's: echo 1, more influence 1, home box touches delta 1 = 3.
export const DELTA: Counts = { delta: { lio: 1, sae: 2 }, charlie: { lio: 3 }, echo: { sae: 1 } };
