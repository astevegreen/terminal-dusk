// The checks on the eras' events (eraEvents.ts) for createGame: the ruleset's are well formed and need no player, and
// a setup names only known ones, each once and with its own era.
import { findBadStep, findInSteps } from "./stepChecks.ts";
import type { CardId, EngineError, EraEventDef, Ruleset, Setup, Step } from "./types.ts";

const invalidRuleset = (message: string): EngineError => ({ code: "invalidRuleset", message });
const invalidSetup = (message: string): EngineError => ({ code: "invalidSetup", message });

/**
 * Why the ruleset's era events are unusable, or null; a ruleset without any leaves the list out. Each has an id that
 * no card (`cards`) and no other event has, an era, and an effect of steps that need no player (needsPlayer).
 */
export function eraEventsError(events: unknown, cards: ReadonlySet<CardId>): EngineError | null {
  if (events === undefined) return null;
  if (!Array.isArray(events) || events.length === 0) {
    return invalidRuleset("The ruleset's era events must be a list of at least one (leave it out for none).");
  }
  const seen = new Set<CardId>(cards);
  for (const event of events as Partial<EraEventDef>[]) {
    const { id, era, effect } = event ?? {};
    if (typeof id !== "string" || id.length === 0) return invalidRuleset("An era event needs an id.");
    if (seen.has(id)) return invalidRuleset(`Era event ${id} has the id of a card or of another era event.`);
    seen.add(id);
    if (typeof era !== "string" || era.length === 0) return invalidRuleset(`Era event ${id} needs an era.`);
    if (!Array.isArray(effect) || effect.length === 0) return invalidRuleset(`Era event ${id} needs an effect.`);
    const bad = findInSteps(effect, needsPlayer) ?? findBadStep(effect);
    if (bad !== null) return invalidRuleset(`Era event ${id}'s effect ${bad}`);
  }
  return null;
}

/**
 * Why `step` itself can't be in an era's event, or null. Nobody plays the event, so it holds nothing that belongs to
 * the side that played a card: a playedBy test, a draw, a raise of Escalation (a crisis is charged to the side that
 * caused it), a discard, a reaction left for later. A list of what is allowed, so a new kind of step is refused until
 * it is added here and in the content schema.
 */
function needsPlayer(step: Step): string | null {
  switch (step.op) {
    case "choose":
      return step.decision.kind === "yesNo" ? null : "asks both sides to pick a card; only a turn's opening does.";
    case "if":
      return step.cond.op === "playedBy" ? "tests which side played it, but nobody plays an era's event." : null;
    case "escalate":
      return step.by > 0 ? "raises Escalation, but nobody plays an era's event, so no side can have caused it." : null;
    case "forEach":
    case "marker":
    case "spendPoints":
    case "addInfluence":
    case "removeInfluence":
    case "moveScore":
    case "modifier":
    case "revealHand":
      return null;
    default:
      return `has a ${step.op} step, which an era's event can't have: nobody plays it.`;
  }
}

/**
 * Why the era events the setup names are wrong, or null: each is in the ruleset, belongs to the era that names it, and
 * is named once, by an entry that starts a new era. Run after erasError.
 */
export function setupEraEventsError(ruleset: Ruleset, setup: Setup): EngineError | null {
  const used = new Set<CardId>();
  for (const { era, eraEvent, extendsEra } of setup.eras ?? []) {
    if (eraEvent === undefined) continue;
    const event = ruleset.eraEvents?.find((e) => e.id === eraEvent);
    if (event === undefined) return invalidSetup(`Era ${era}'s event ${eraEvent} is not in the ruleset.`);
    if (event.era !== era) return invalidSetup(`Era ${era} has event ${eraEvent}, which belongs to era ${event.era}.`);
    if (extendsEra === true) return invalidSetup(`Era ${era} adds to the era in play, so it can't have an event.`);
    if (used.has(eraEvent)) return invalidSetup(`Era event ${eraEvent} is in the setup twice.`);
    used.add(eraEvent);
  }
  return null;
}
