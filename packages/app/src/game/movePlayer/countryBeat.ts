// What a beat shows on its country (#887, piece 3 of docs/proposals/visible-events.md). While the rival's move plays,
// the screen keeps the frame before it, so each influence event is folded onto that frame's numbers one beat at a time:
// the plaque ticks, a "+1" or "-1" rises in the side's colour, and a change of control sweeps the bar. Only these four
// events change influence (placing.ts, influenceStep.ts, intervening.ts, realign.ts), and `countryBeat.test.ts` checks that folding a
// frame's events onto the frame before gives the numbers of the frame itself. Everything here is read from the
// events (Decision 6); the engine's public `controller` is asked only about the one country an event names, before
// and after that event's own change, never about two frames (Decision (architect) on #887).
import { controller } from "@terminal-dusk/engine";
import type { CountryId, GameEvent, InfluenceEntry, PublicState, Side } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../../displayText.ts";

const otherSide = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** A change of influence in one country, for each side. */
export type Tally = { lio: number; sae: number };

/** The changes so far, by country. */
export type Overlay = ReadonlyMap<CountryId, Tally>;

export const NO_OVERLAY: Overlay = new Map();

/** What one event changes: the country and each side's change, or null when it changes no influence. */
export function changeOf(event: GameEvent): { country: CountryId; by: Tally } | null {
  const by: Tally = { lio: 0, sae: 0 };
  switch (event.kind) {
    case "influencePlaced":
      by[event.side] = 1;
      break;
    case "influenceChanged":
      by[event.side] = event.change;
      break;
    case "intervened":
      by[otherSide(event.side)] = -event.removed;
      by[event.side] = event.added;
      break;
    case "realigned":
      if (event.loser !== null) by[event.loser] = -event.removed;
      break;
    default:
      return null;
  }
  return { country: event.country, by };
}

/** The changes of `events` up to and including the one at `last` (-1: none), added up by country. */
export function overlayOf(events: readonly GameEvent[], last: number): Overlay {
  const overlay = new Map<CountryId, Tally>();
  for (const event of events.slice(0, last + 1)) {
    const change = changeOf(event);
    if (change === null) continue;
    const had = overlay.get(change.country) ?? { lio: 0, sae: 0 };
    overlay.set(change.country, { lio: had.lio + change.by.lio, sae: had.sae + change.by.sae });
  }
  return overlay;
}

/** `pub` with `overlay`'s changes on its influence (never below 0); `pub` itself when there are none. */
export function withInfluence(pub: PublicState, overlay: Overlay): PublicState {
  if (overlay.size === 0) return pub;
  const rest = new Map(overlay);
  const influence: InfluenceEntry[] = (pub.influence ?? []).map((entry) => {
    const by = rest.get(entry.country);
    if (by === undefined) return entry;
    rest.delete(entry.country);
    return { ...entry, lio: Math.max(0, entry.lio + by.lio), sae: Math.max(0, entry.sae + by.sae) };
  });
  for (const [country, by] of rest) influence.push({ country, lio: Math.max(0, by.lio), sae: Math.max(0, by.sae) });
  return { ...pub, influence };
}

/** Whether the Contingency draw card has just shown the draw of the intervention at `index`: the event before it (a
 *  reshuffle or a redraw's notice aside) is a Contingency draw of its number (#907). The chip then has no draw to repeat. */
export function cardShowsDraw(events: readonly GameEvent[], index: number): boolean {
  const event = events[index];
  if (event?.kind !== "intervened") return false;
  const before = events
    .slice(0, index)
    .reverse()
    .find((e) => e.kind !== "contingencyDeckReshuffled" && e.kind !== "abilityRedraw");
  return before?.kind === "contingencyDrawn" && before.value === event.draw;
}

/** The part of a beat's change that the draw decided: a number to show beside the country first, or null. With
 *  `onCard` (the draw card showed it) an intervention shows only the tech step, which the card does not say. */
export function drawChip(event: GameEvent, onCard = false): string | null {
  if (event.kind === "intervened") {
    if (onCard) return event.tech === 1 ? "+ 1 tech" : null;
    return `${event.draw}${event.tech === 1 ? " + 1 tech" : ""}`;
  }
  if (event.kind === "realigned") return `${SIDE_NAME.lio} ${event.totals.lio} v ${SIDE_NAME.sae} ${event.totals.sae}`;
  return null;
}

/** What the draw chip's number is, for a screen reader (#1027): the chip itself shows the number alone. Null: the chip is not read. */
export function drawChipName(event: GameEvent, onCard = false): string | null {
  if (event.kind !== "intervened") return null;
  if (onCard) return event.tech === 1 ? "Plus 1 tech" : null;
  return `Contingency draw ${event.draw}${event.tech === 1 ? ", plus 1 tech" : ""}`;
}

/** The share of a beat that the draw shows alone, before the result lands. */
export const DRAW_SHARE = 0.4;

/** How long into a beat of `ms` the result lands (0: at once, for an event with no draw, or one the card showed). */
export const resultAfterMs = (event: GameEvent, ms: number, onCard = false): number => {
  if (event.kind === "intervened" && onCard) return 0;
  return drawChip(event) === null ? 0 : ms * DRAW_SHARE;
};

/** A "+1" or "-1" that rises from the country, in the colour of the side whose influence it is. */
export type Rise = { side: Side; text: string };

/** The numbers an event raises: one for each side whose influence changed. */
export function risesOf(event: GameEvent): Rise[] {
  const change = changeOf(event);
  if (change === null) return [];
  const rises: Rise[] = [];
  for (const side of ["lio", "sae"] as const) {
    const by = change.by[side];
    if (by !== 0) rises.push({ side, text: by > 0 ? `+${by}` : `-${-by}` });
  }
  return rises;
}

/** What the map draws on the country of the beat playing now. */
export type CountryFx = {
  /** One for each beat, so a country hit twice running starts its animation again. */
  id: number;
  country: CountryId;
  /** The draw beside the country, until the beat ends. */
  chip: string | null;
  /** What the chip's number is, read aloud; null when the chip is not read. */
  chipName: string | null;
  /** Set once the result has landed: the numbers that rose, the sides whose plaque number ticked, and the control. */
  rises: readonly Rise[];
  ticked: readonly Side[];
  /** When control changed: who had it before ("lio", "sae" or "none"), so the bar sweeps from that colour. */
  sweepFrom: string | null;
};

/** The beat's country effect: its event is one of the four, at `index` of `events`, on `held`'s numbers. */
export function countryFx(
  id: number,
  held: PublicState,
  events: readonly GameEvent[],
  index: number,
  resolved: boolean,
): CountryFx | null {
  const event = events[index];
  const change = event === undefined ? null : changeOf(event);
  if (event === undefined || change === null) return null;
  const onCard = cardShowsDraw(events, index);
  const chip = drawChip(event, onCard);
  const chipName = drawChipName(event, onCard);
  if (!resolved) return { id, country: change.country, chip, chipName, rises: [], ticked: [], sweepFrom: null };
  const rises = risesOf(event);
  const before = controller(withInfluence(held, overlayOf(events, index - 1)), change.country) ?? "none";
  const after = controller(withInfluence(held, overlayOf(events, index)), change.country) ?? "none";
  return {
    id,
    country: change.country,
    chip,
    chipName,
    rises,
    ticked: rises.map((r) => r.side),
    sweepFrom: before === after ? null : before,
  };
}

/** The points a side is spending, and how many are left (the banner counts them down). */
export type Spend = { side: Side; amount: number; left: number };

const POINT_EVENTS = new Set<string>([
  "pointsSpent",
  "influencePlaced",
  "realigned",
  "intervened",
  "techRaceAttempted",
]);

/** The spend after one event: a `pointsSpent` starts one; a placement costs its cost, a realignment attempt 1, and an
 *  intervention or a tech race attempt takes all that is left (actionMenu.ts, #316). */
export function spendAfter(spend: Spend | null, event: GameEvent): Spend | null {
  if (event.kind === "pointsSpent") return { side: event.side, amount: event.amount, left: event.amount };
  if (spend === null || spend.left === 0 || !POINT_EVENTS.has(event.kind)) return spend;
  // Another side's placement is no part of this side's points (a stale spend from an earlier move).
  if ("side" in event && event.side !== spend.side) return spend;
  let used = spend.left;
  if (event.kind === "influencePlaced") used = event.cost;
  else if (event.kind === "realigned") used = 1;
  return { ...spend, left: Math.max(0, spend.left - used) };
}

/** The spend after all of `events`. */
export const foldSpend = (spend: Spend | null, events: readonly GameEvent[]): Spend | null =>
  events.reduce((left: Spend | null, event) => spendAfter(left, event), spend);

/** The count for the banner at the beat on `events[index]`, `before` being the spend before that frame; null when the
 *  event is no part of spending points, or the points were all spent already. */
export function countdownAt(before: Spend | null, events: readonly GameEvent[], index: number): Spend | null {
  const event = events[index];
  if (event === undefined || !POINT_EVENTS.has(event.kind)) return null;
  const was = foldSpend(before, events.slice(0, index));
  if (event.kind !== "pointsSpent" && (was === null || was.left === 0)) return null;
  if (event.kind !== "pointsSpent" && "side" in event && event.side !== was?.side) return null;
  return spendAfter(was, event);
}

/** "SAE: 3 points, 1 left". */
export const countdownText = (spend: Spend): string =>
  `${SIDE_NAME[spend.side]}: ${spend.amount} point${spend.amount === 1 ? "" : "s"}, ${spend.left} left`;
