// The fuzz checks for a card's fixed changes (#1106, plan step 3c): what the events of a step say about influence is
// exactly what changed on the map, so the app may show a move from its events alone, and an influenceChanged never
// says 0.
import type { GameEvent, PublicState, Side } from "@terminal-dusk/engine";
import type { GameStep } from "./coverage.ts";

/** What the games reached, counted by checkFixed. */
export type FixedSeen = { added: number; removed: number };
export const noFixedSeen = (): FixedSeen => ({ added: 0, removed: 0 });

/** Each side's influence by country, as "country side" keys, without the zeros. */
const counts = ({ influence }: PublicState): Map<string, number> =>
  new Map(
    (influence ?? []).flatMap((e) =>
      (["lio", "sae"] as const).filter((side) => e[side] !== 0).map((side) => [`${e.country} ${side}`, e[side]]),
    ),
  );

/** The changes `event` says it made: country, side and signed amount. */
function said(event: GameEvent): [string, Side, number][] {
  switch (event.kind) {
    case "influencePlaced":
      return [[event.country, event.side, 1]];
    case "influenceChanged":
      return [[event.country, event.side, event.change]];
    case "intervened": {
      const rival = event.side === "lio" ? "sae" : "lio";
      return [
        [event.country, rival, -event.removed],
        [event.country, event.side, event.added],
      ];
    }
    case "realigned":
      return event.loser === null ? [] : [[event.country, event.loser, -event.removed]];
    default:
      return [];
  }
}

/** Checks one step of a game: the influence before it, with what its events say added, is the influence after it. */
export function checkFixed({ before, events, after }: GameStep, seen: FixedSeen): void {
  for (const event of events) {
    if (event.kind !== "influenceChanged") continue;
    if (event.change === 0) throw new Error(`an influenceChanged in ${event.country} says 0`);
    if (event.change > 0) seen.added++;
    else seen.removed++;
  }
  if (before === null) return;
  const now = counts(before.public);
  for (const [country, side, change] of events.flatMap(said)) {
    const key = `${country} ${side}`;
    const next = (now.get(key) ?? 0) + change;
    if (next === 0) now.delete(key);
    else now.set(key, next);
  }
  const sorted = (map: Map<string, number>): string => JSON.stringify([...map].sort(([a], [b]) => (a < b ? -1 : 1)));
  if (sorted(now) !== sorted(counts(after.public))) {
    throw new Error("the step's events don't add up to its change of influence");
  }
}
