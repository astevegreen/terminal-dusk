// Triggers (docs/architecture.md, section 4): reactions a card leaves behind, kept in public state and run
// only at fixed hook points. The hooks so far are a card being played and the turn's end; the one duration
// lasts until the end of the turn the trigger was set in.
//
// Firing a hook pushes one program per waiting trigger onto the resolution stack at once, the first set on
// top, so each finishes before the next starts. A decision inside a reaction pauses the stack as any other
// does. A trigger set while they run was not pushed, so it waits for the hook's next time. A reaction can
// neither play a card nor end a turn, so a trigger can never make its own hook happen again.
import { copyJson } from "./copy.ts";
import { hasMarker } from "./markers.ts";
import type {
  ActiveTrigger,
  Binding,
  CardId,
  Frame,
  GameEvent,
  GameState,
  HookId,
  Side,
  Step,
  TriggerFilter,
} from "./types.ts";

type TriggerStep = Extract<Step, { op: "trigger" }>;

/**
 * Runs a `trigger` step for the card `source`: the trigger joins the end of the list, to end with the
 * current turn, and everyone is told. `player`, the side that picked or played the card, goes with it, so the
 * reaction's "player" draws (a neutral card's) use that side's deck; so does `worldFor`, the owner of a
 * rival's card, so the reaction's draws from that deck use the World deck, whoever's play fires it.
 * Edits `state`, a working copy.
 */
export function setTrigger(
  state: GameState,
  source: CardId,
  step: TriggerStep,
  events: GameEvent[],
  by: { player: Side | undefined; worldFor: Side | undefined },
): void {
  const expires = { kind: step.duration.kind, turn: state.public.turn };
  const trigger: ActiveTrigger = { source, hook: step.hook, do: copyJson(step.do), expires };
  if (step.filter !== undefined) trigger.filter = copyJson(step.filter);
  if (step.once === true) trigger.once = true;
  if (by.player !== undefined) trigger.player = by.player;
  if (by.worldFor !== undefined) trigger.worldFor = by.worldFor;
  state.public.triggers.push(trigger);
  events.push({ kind: "triggerSet", visibility: "public", source, hook: step.hook });
}

/**
 * Called as each program leaves the stack. When it is the program of the card a side is playing (its
 * event, its points, or a rival card's both, in the chosen order), the card has fully resolved: every
 * cardPlayed trigger but the card's own whose filter holds fires, with `card` and `player` bound. Every
 * filter is tested before any reaction runs; one that fails leaves its trigger waiting, with no event. A
 * `once` trigger that fires leaves the list now, before its reaction runs. The card is still in `inPlay`;
 * it goes to the discard pile once they finish. Opening cards (no play made yet) never fire it.
 */
export function afterProgram(state: GameState, finished: Frame, events: GameEvent[]): void {
  const pub = state.public;
  const played = pub.inPlay[0];
  const isPlay = finished.kind === "program" && pub.playsMade > 0 && pub.inPlay.length === 1;
  if (!isPlay || finished.source !== played || played === undefined) return;
  // LIO makes the plays with an even count before them, so the play just counted tells who made it: turn.ts
  // asks for each play by this same count. Not `inPlayBy`, which is null for a play for points with no event.
  // Hypersonics' extra play, offered only after all the normal plays and not counted, is its holder's.
  const player = pub.techRace?.extraPlay ?? ((pub.playsMade - 1) % 2 === 0 ? "lio" : "sae");
  const reacting = pub.triggers.filter(
    (t) => t.hook === "cardPlayed" && t.source !== played && filterHolds(state, t, player),
  );
  pub.triggers = pub.triggers.filter((t) => t.once !== true || !reacting.includes(t));
  pushReactions(
    state,
    reacting,
    [
      { name: "card", value: played },
      { name: "player", value: player },
    ],
    events,
  );
}

/**
 * The turn's last play has finished: every turnEnd trigger leaves the list. Each whose filter holds (or
 * that has none) fires, with `turn` bound: firing is how a turnEnd trigger ends. The rest do not fire and
 * emit triggerEnded instead, first, in the order they were set. Every filter is tested before any reaction
 * runs. `turnEndFired` keeps the hook from firing twice while they run.
 */
export function fireTurnEnd(state: GameState, events: GameEvent[]): void {
  const pub = state.public;
  pub.turnEndFired = true;
  const waiting = pub.triggers.filter((t) => t.hook === "turnEnd");
  pub.triggers = pub.triggers.filter((t) => t.hook !== "turnEnd");
  const firing = waiting.filter((t) => filterHolds(state, t, undefined));
  for (const { source, hook } of waiting.filter((t) => !firing.includes(t))) {
    events.push({ kind: "triggerEnded", visibility: "public", source, hook });
  }
  pushReactions(state, firing, [{ name: "turn", value: pub.turn }], events);
}

/**
 * Whether `trigger` may fire now: it has no filter, or its filter holds. `has` reads the lasting markers set
 * so far; `playedBy` the side that made the play that fired the hook, `player` (none at turnEnd: false).
 */
function filterHolds(state: GameState, trigger: ActiveTrigger, player: Side | undefined): boolean {
  const { filter } = trigger;
  if (filter === undefined) return true;
  return filter.op === "has" ? hasMarker(state, filter.marker) : filter.side === player;
}

/** Tells everyone each trigger fired, in set order, and pushes their programs with the first set on top. */
function pushReactions(state: GameState, triggers: ActiveTrigger[], vars: Binding[], events: GameEvent[]): void {
  for (const { source, hook } of triggers) events.push({ kind: "triggerFired", visibility: "public", source, hook });
  for (const trigger of [...triggers].reverse()) {
    const steps = copyJson(trigger.do);
    const frame: Frame = { kind: "program", steps, next: 0, vars: copyJson(vars), source: trigger.source };
    if (trigger.player !== undefined) frame.player = trigger.player;
    if (trigger.worldFor !== undefined) frame.worldFor = trigger.worldFor;
    state.public.stack.push(frame);
  }
}

/**
 * The current turn is ending: each trigger still waiting, set to last until then, is removed in the order
 * they were set, and each emits triggerEnded. Edits `state`, a working copy.
 */
export function endTurnTriggers(state: GameState, events: GameEvent[]): void {
  const turn = state.public.turn;
  const ending = state.public.triggers.filter((t) => t.expires.kind === "turnEnd" && t.expires.turn === turn);
  state.public.triggers = state.public.triggers.filter((t) => !ending.includes(t));
  for (const { source, hook } of ending) events.push({ kind: "triggerEnded", visibility: "public", source, hook });
}

/** The game has ended: every trigger still waiting is removed, in the order set, each with triggerEnded. */
export function endAllTriggers(state: GameState, events: GameEvent[]): void {
  const ending = state.public.triggers;
  state.public.triggers = [];
  for (const { source, hook } of ending) events.push({ kind: "triggerEnded", visibility: "public", source, hook });
}

/**
 * Why a trigger step's values are unusable, or null: a hook and duration the engine knows, a reaction, and
 * when given, a filter it can test at that hook and a `once` of true on a cardPlayed trigger.
 */
export function badTrigger(step: TriggerStep): string | null {
  if (step.hook !== "cardPlayed" && step.hook !== "turnEnd")
    return "sets a trigger for a hook the engine doesn't have.";
  if (!Array.isArray(step.do) || step.do.length === 0) return "sets a trigger with no steps to run.";
  if (step.duration?.kind !== "turnEnd") return "sets a trigger with a duration the engine doesn't have.";
  if (step.filter !== undefined) {
    const bad = badFilter(step.filter, step.hook);
    if (bad !== null) return bad;
  }
  if (step.once === undefined) return null;
  if (step.once !== true) return "sets a trigger whose once is not true (leave it out for one that fires each time).";
  return step.hook === "cardPlayed" ? null : "sets a once trigger on a hook other than cardPlayed.";
}

/** Why a trigger's filter is unusable at `hook`, or null: a `has` naming a label, or (cardPlayed) a `playedBy` LIO or SAE. */
function badFilter(filter: TriggerFilter, hook: HookId): string | null {
  // Card data may hold anything here, so not even an object is taken for granted.
  if (typeof filter !== "object" || filter === null)
    return "sets a trigger whose filter is not a has or playedBy test.";
  if (filter.op === "has") {
    return typeof filter.marker === "string" && filter.marker.length > 0
      ? null
      : "sets a trigger whose has filter names an empty or non-text marker.";
  }
  if (filter.op !== "playedBy") return "sets a trigger whose filter is not a has or playedBy test.";
  if (hook !== "cardPlayed") return "sets a turnEnd trigger filtered on playedBy, but no play fires that hook.";
  return filter.side === "lio" || filter.side === "sae"
    ? null
    : 'sets a trigger filtered on playedBy a side that is not "lio" or "sae".';
}
