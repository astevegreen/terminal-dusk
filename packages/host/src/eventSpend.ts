// What a spend that a card's event gives is worth now, for a yes/no card's answer lines (playtest round 4): the rule
// stays in the engine (modifiedOps), and the app may not call it (docs/architecture.md, Guardrails). The Unified
// command bonus is left out on purpose: it adds only to a card played for points.
import { modifiedOps } from "@terminal-dusk/engine";
import type { ActiveModifier, Side } from "@terminal-dusk/engine";

/** The points `side` gets from an event's spend of `printed` points made at once, with `modifiers` in force. */
export function eventSpendNow(printed: number, modifiers: readonly Pick<ActiveModifier, "mod">[], side: Side): number {
  return modifiedOps(printed, modifiers, side);
}
