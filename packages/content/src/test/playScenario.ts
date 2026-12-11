// Test helper: plays a real scenario to its end with the first legal answer every time, started as
// packages/host/src/firstDeck.ts starts a game (empty hands, Era 1's cards in the draw pile), optionally on a map
// from another scenario as sixRegionMapConfig does. It records the turns on which the eras scored, so a test can
// check the scenario's era ends from what the engine did, not from the file.
import { apply, createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { GameEvent, Setup } from "@terminal-dusk/engine";
import type { Scenario } from "../../schema/scenario.ts";
import { ERA_1_CARDS } from "../era1.ts";
import { FIRST_DECK_RULESET } from "../firstDeckRules.ts";
import { scenarioSetup } from "../scenario.ts";

/** The state createGame returns, named from it as this helper only hands it on. */
type State = Extract<ReturnType<typeof createGame>, { ok: true }>["value"]["state"];

/** More answers than any real game needs; past it the game is taken not to end. */
const MOST_ANSWERS = 5000;

/**
 * Plays `scenario` from `seed` to its end, on `map` when given (the scenario's own map otherwise). Returns the turns
 * its regions scored on, the turn each era entered on, the first turn any of `watched` was in a hand, the draw pile
 * or the discard pile (null if never), and its last state.
 */
export function playScenario(scenario: Scenario, seed: string, map?: Setup["map"], watched: readonly string[] = []) {
  const setup: Setup = {
    seedHash: seedHash(seed),
    hands: { lio: [], sae: [] },
    deck: ERA_1_CARDS.map((c) => c.id),
    ...scenarioSetup(scenario),
    ...(map === undefined ? {} : { map }),
  };
  const made = createGame(FIRST_DECK_RULESET, setup, seed);
  if (!made.ok) throw new Error(`createGame refused: ${made.error.code}`);
  let state = made.value.state;
  const scored = new Set<number>();
  const eraTurns: Record<string, number> = {};
  const isWatched = new Set(watched);
  let watchedFirstSeen: number | null = null;
  let answers = 0;
  while (state.public.status.kind === "active") {
    if (answers++ === MOST_ANSWERS) throw new Error(`the ${scenario.id} game did not end`);
    const ending = state.public.turn;
    const step = answerFirst(state);
    state = step.state;
    noteEvents(step.events, ending, state.public.turn, scored, eraTurns);
    if (watchedFirstSeen === null && anyInPlay(state, isWatched)) watchedFirstSeen = state.public.turn;
  }
  return { scoredTurns: [...scored].sort((a, b) => a - b), eraTurns, watchedFirstSeen, last: state };
}

/** Answers the first pending decision with its first legal answer, and returns the new state with its events. */
function answerFirst(state: State): { state: State; events: readonly GameEvent[] } {
  const decision = state.public.pending[0]!;
  const legal = legalAnswers(FIRST_DECK_RULESET, state, decision.side);
  // The opening's bid (#1073): the same first answer on both sides would tie for ever, so SAE bids its highest; the
  // winner then places second (#1097), the last of its two answers.
  const last = (decision.kind === "bidContingency" && decision.side === "sae") || decision.kind === "openingOrder";
  const value = (last ? legal.at(-1) : legal[0])!;
  const applied = apply(FIRST_DECK_RULESET, state, { decisionId: decision.id, side: decision.side, value });
  if (!applied.ok) throw new Error(`apply refused: ${applied.error.code}`);
  return { state: applied.value.state, events: applied.value.events };
}

/** True when one of the watched cards is in a hand, the draw pile or the discard pile. */
function anyInPlay(state: State, watched: ReadonlySet<string>): boolean {
  return [...state.private.lio.hand, ...state.private.sae.hand, ...state.secret.deck, ...state.public.discard].some(
    (id) => watched.has(id),
  );
}

/** Records the turns on which regions scored and eras started, from the events one answer produced. */
function noteEvents(
  events: readonly GameEvent[],
  ending: number,
  turnNow: number,
  scored: Set<number>,
  eraTurns: Record<string, number>,
): void {
  for (const event of events) {
    // Regions score at the end of the turn that was in play when the answer came in.
    if (event.kind === "regionScored") scored.add(ending);
    // An era starts as its turn begins, so the turn has moved on by the time the answer that ended the last returns.
    if (event.kind === "eraStarted") eraTurns[event.era] = Math.max(ending, turnNow);
  }
}
