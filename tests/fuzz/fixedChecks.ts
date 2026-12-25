// The fuzz checks for a card's fixed changes (#1106, plan step 3c): what the events of a step say about influence is
// exactly what changed on the map, so the app may show a move from its events alone, and an influenceChanged never
// says 0. The same for the score track (step 3d): each scoreChanged goes on from the last, and the last is where the
// track stands.
import type { GameEvent, PublicState, Side } from "@terminal-dusk/engine";
import type { GameStep } from "./coverage.ts";

/** What the games reached, counted by checkFixed; `wonByCard`: a card's move took the track to its end. */
export type FixedSeen = { added: number; removed: number; scored: number; wonByCard: number };
export const noFixedSeen = (): FixedSeen => ({ added: 0, removed: 0, scored: 0, wonByCard: 0 });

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

type ScoreChanged = Extract<GameEvent, { kind: "scoreChanged" }>;
type InfluenceChanged = Extract<GameEvent, { kind: "influenceChanged" }>;

/** Whether `source` is the era's event that ran in the step, which nobody plays. */
const isEraEvent = (source: string | undefined, { before, events }: GameStep): boolean =>
  source !== undefined &&
  (before?.public.eraEvent === source || events.some((e) => e.kind === "eraEventStarted" && e.event === source));

/** Checks whose doing a card's own change is: it names card and side together, and an era's event only itself. */
function checkCredit({ kind, source, by }: ScoreChanged | InfluenceChanged, step: GameStep): void {
  const played = source !== undefined && !isEraEvent(source, step);
  if (played !== (by !== undefined)) {
    throw new Error(`a ${kind} of ${source} names ${by ?? "no side"} as the side that made it`);
  }
}

/** Checks a move of the score a card made: one to the track's end ends the game. */
function checkCardsMove({ to, source }: ScoreChanged, { after: { public: pub } }: GameStep, seen: FixedSeen): void {
  if (source === undefined) return;
  seen.scored++;
  if (Math.abs(to) !== pub.map?.scoring?.track.end) return;
  if (pub.status.kind !== "over") throw new Error("a card took the score to its end and the game goes on");
  seen.wonByCard++;
}

/** Checks the score track's events: each from where the one before it stopped, and the last where the track stands. */
function checkScore(step: GameStep, seen: FixedSeen): void {
  const { before, events, after } = step;
  let at = before?.public.score;
  for (const event of events) {
    if (event.kind !== "scoreChanged") continue;
    if (before !== null && event.from !== at) throw new Error(`a scoreChanged goes from ${event.from}, not ${at}`);
    at = event.to;
    checkCredit(event, step);
    checkCardsMove(event, step, seen);
  }
  if (before !== null && at !== after.public.score) throw new Error("the score track moved without an event");
}

/** Checks one step of a game: the influence before it, with what its events say added, is the influence after it. */
export function checkFixed(step: GameStep, seen: FixedSeen): void {
  const { before, events, after } = step;
  for (const event of events) {
    if (event.kind !== "influenceChanged") continue;
    checkCredit(event, step);
    if (event.change === 0) throw new Error(`an influenceChanged in ${event.country} says 0`);
    if (event.change > 0) seen.added++;
    else seen.removed++;
  }
  checkScore(step, seen);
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
