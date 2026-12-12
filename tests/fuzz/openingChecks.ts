// The opening's checks (#1073, #1097), shared by the test-map opening suite and the shipped base game's suite: the
// bid ends with the higher number's side choosing to place first or second, told once; the side it names places all
// its points first, then the other; every placement is in the placing side's own list.
import type { GameEvent, MapOpening, Side } from "@terminal-dusk/engine";
import { expect } from "vitest";
import type { GameStep } from "./coverage.ts";

/** What the opening checks saw across games: tied bids, bid winners, and whether the winner placed first or second. */
export type OpeningSeen = { ties: number; winners: Record<Side, number>; winnerFirst: number; winnerSecond: number };

export const noOpeningSeen = (): OpeningSeen => ({
  ties: 0,
  winners: { lio: 0, sae: 0 },
  winnerFirst: 0,
  winnerSecond: 0,
});

/** The opening's events of one game, up to turn 1's opening picks, checked against its opening data. */
export function checkOpening(opening: MapOpening, steps: readonly GameStep[], seen: OpeningSeen): void {
  const events: GameEvent[] = [];
  for (const step of steps) {
    events.push(...step.events);
    if (step.after.public.pending.some((d) => d.kind === "chooseCard")) break;
  }
  const bids = events.filter((e) => e.kind === "openingBid");
  const last = bids.at(-1)!;
  for (const b of bids.slice(0, -1)) expect(b.winner).toBeNull();
  seen.ties += bids.length - 1;
  const winner: Side = last.lio > last.sae ? "lio" : "sae";
  expect(last.winner).toBe(winner);
  seen.winners[winner]++;
  const chosen = events.filter((e) => e.kind === "openingOrderChosen");
  expect(chosen).toHaveLength(1);
  const order = chosen[0]!;
  if (order.kind !== "openingOrderChosen") throw new Error("no order chosen");
  expect(order.side).toBe(winner);
  if (order.first === winner) seen.winnerFirst++;
  else seen.winnerSecond++;
  const second: Side = order.first === "lio" ? "sae" : "lio";
  const placed = events.filter((e) => e.kind === "influencePlaced");
  expect(placed.map((e) => (e.kind === "influencePlaced" ? e.side : null))).toEqual([
    ...new Array<Side>(opening.influence).fill(order.first),
    ...new Array<Side>(opening.influence).fill(second),
  ]);
  for (const e of placed) {
    if (e.kind === "influencePlaced") expect(opening.countries[e.side]).toContain(e.country);
  }
}
