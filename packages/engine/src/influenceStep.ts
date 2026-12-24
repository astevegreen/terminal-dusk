// The addInfluence and removeInfluence steps (#1106; docs/design/cards/deck-plan.md, "Notation used in the era
// files"): a card's event changes one side's influence in one named country by a fixed amount. Nobody chooses, so
// neither the side's reach nor a region Escalation has closed matters, and it spends no points. Removing stops at 0.
// In a game without a map, or on a map that lacks the country, the step changes nothing and the card goes on.
import { addInfluence, removeInfluence } from "./influence.ts";
import type { InfluenceStep } from "./influenceTypes.ts";
import type { EngineError, Frame, GameEvent, GameState } from "./types.ts";

/**
 * Runs the step for `program`, the running card's frame, with an influenceChanged event when the influence changed.
 * A program with no card or no player is invalidProgram, in a game with a map or without: the event names both.
 * Edits `state`, apply's working copy, in place.
 */
export function runInfluence(
  state: GameState,
  step: InfluenceStep,
  program: Extract<Frame, { kind: "program" }> | undefined,
  events: GameEvent[],
): EngineError | null {
  const { source, player: by } = program ?? {};
  if (source === undefined || by === undefined) {
    return { code: "invalidProgram", message: `The ${step.op} step needs its card and the side that played it.` };
  }
  const { side, country, amount } = step;
  const held = (): number => state.public.influence?.find((entry) => entry.country === country)?.[side] ?? 0;
  const before = held();
  const change = step.op === "addInfluence" ? addInfluence : removeInfluence;
  const { influence } = change(state, side, country, amount).public;
  if (influence !== undefined) state.public.influence = influence;
  const made = held() - before;
  if (made !== 0)
    events.push({ kind: "influenceChanged", visibility: "public", side, country, change: made, source, by });
  return null;
}

/** Why the step is malformed, or null. Card data may hold anything here. */
export function badInfluence({ side, country, amount }: InfluenceStep): string | null {
  if (side !== "lio" && side !== "sae") return 'changes the influence of a side that is not "lio" or "sae".';
  if (typeof country !== "string" || country.length === 0) return "changes influence in no named country.";
  return Number.isInteger(amount) && amount >= 1
    ? null
    : "changes influence by an amount that is not a whole number, 1 or more.";
}
