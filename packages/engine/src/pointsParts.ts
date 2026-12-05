// A card's points now, and what changed them (#914; Decision (architect) on #914): the same sum the engine spends
// (runSpendPoints: modifiedOps, then Unified command's bonus), split into the change each thing really made, so a
// screen can say "3: 2, +1 Unified command". Pure over public data, so a host can work it out from a view.
import { pointsBonus } from "./abilities.ts";
import type { CardId, PublicState, Side } from "./types.ts";

/** One change to the printed value: a modifier (named by its card), the "never below 0" floor, or Unified command. */
export type PointsPart =
  | { kind: "modifier"; card: CardId; add: number }
  | { kind: "floor"; add: number }
  | { kind: "unifiedCommand"; add: number };

/** The points a card played for its points would give `side` now, and the changes that make them, in order. */
export type PointsParts = { total: number; parts: PointsPart[] };

/**
 * `ops` as `side` would spend it now: each opsValue modifier in force for that side or both, in list order, with the
 * change it really made after its own `min` (modifiers that changed nothing are left out); a `floor` part when the
 * value would fall below 0; then Unified command's ready bonus. The printed `ops` plus every part's `add` is `total`,
 * which always equals `modifiedOps(ops, modifiers, side) + pointsBonus(pub, side)`.
 */
export function pointsParts(pub: Pick<PublicState, "modifiers" | "abilities">, ops: number, side: Side): PointsParts {
  const parts: PointsPart[] = [];
  let value = ops;
  for (const { source, mod } of pub.modifiers) {
    if (mod.hook !== "opsValue" || (mod.side !== side && mod.side !== "both")) continue;
    let next = value + mod.add;
    if (mod.min !== undefined) next = Math.max(next, mod.min);
    if (next !== value) parts.push({ kind: "modifier", card: source, add: next - value });
    value = next;
  }
  if (value < 0) {
    parts.push({ kind: "floor", add: -value });
    value = 0;
  }
  const bonus = pointsBonus(pub, side);
  if (bonus !== 0) parts.push({ kind: "unifiedCommand", add: bonus });
  return { total: value + bonus, parts };
}
