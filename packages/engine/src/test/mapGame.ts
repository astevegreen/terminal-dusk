// Test helpers for spending points on the test map (R16a placing, R16b intervening): a game at LIO's first play,
// with the influence a test needs, and what one side has in one country.
import type { Answer, AnswerValue } from "../decisionTypes.ts";
import type { CountryId, GameState, Side, Step } from "../types.ts";
import { playAnswers, ruleset, startGame } from "./game.ts";
import { mapSetup } from "./map.ts";

/** A spendPoints step: `side` spends `amount` points. */
export const spend = (side: Side, amount: number): Step => ({ op: "spendPoints", side, amount });

/** A map game at LIO's first play, with influence set from `counts` (0 where none is given), or the map's start. */
export function mapGame(counts?: Record<CountryId, { lio?: number; sae?: number }>): GameState {
  const state = playAnswers(startGame(2, 1, ruleset, mapSetup()), 2);
  if (counts === undefined) return state;
  const influence = state.public.influence!.map(({ country }) => ({
    country,
    lio: counts[country]?.lio ?? 0,
    sae: counts[country]?.sae ?? 0,
  }));
  return { ...state, public: { ...state.public, influence } };
}

/** `side`'s influence in `country`. */
export const countOf = (state: GameState, country: CountryId, side: Side): number =>
  state.public.influence!.find((e) => e.country === country)![side];

/** `state` with `side`'s next Contingency draw set to `value` (the deck keeps the same cards). */
export function nextDraw(state: GameState, side: Side, value: number): GameState {
  const order = state.secret.contingency[side];
  const at = order.indexOf(value);
  if (at < 0) throw new Error(`${side}'s deck has no ${value} left`);
  const reordered = [value, ...order.slice(0, at), ...order.slice(at + 1)];
  return { ...state, secret: { ...state.secret, contingency: { ...state.secret.contingency, [side]: reordered } } };
}

/** The answer to the action choice `state` has open. */
export function choose(state: GameState, value: AnswerValue): Answer {
  const d = state.public.pending[0];
  if (d?.kind !== "chooseAction") throw new Error(`no action choice pending: ${JSON.stringify(state.public.pending)}`);
  return { decisionId: d.id, side: d.side, value };
}

/** The action-menu answer that intervenes in `country`. */
export const interveneIn = (country: CountryId): AnswerValue => ({
  kind: "chooseAction",
  action: "intervene",
  country,
});
