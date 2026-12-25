// The rest of a rival card's event after `side`'s own answer (#1164's tiers replay): when `side` plays the rival's card
// for its points with the event after, the event's spend for the rival and its own raise of Escalation come after
// `side`'s action, on the rival's decisions, where Medium's one-answer look (afterValue) does not reach. Reads only the
// guessed state Medium already made from its view.
import { apply, legalAnswers, pendingFor, reconstruct } from "@terminal-dusk/engine";
import type { CardDef, DecisionKind, Ruleset, Side } from "@terminal-dusk/engine";
import { ESCALATION_MAX } from "./ruleNumbers.ts";
import { rivalCanRaise } from "./safety.ts";
import { escalationEffect, escalationOfSteps, rivalSpendsBeforeRaise } from "./unseen.ts";

type Guessed = ReturnType<typeof reconstruct>;
/** A rival answer's rank, lowest first: the rival's own crises, then `side`'s, then Escalation's level. */
type Step = { rank: [number, number, number]; crises: number; next: Guessed };

function before(a: Step["rank"], b: Step["rank"]): boolean {
  const at = a.findIndex((n, i) => n !== b[i]);
  return at >= 0 && a[at]! < b[at]!;
}

/** The rival's decisions inside an event's spend; any other (a new play, a turn's start) ends the look. */
const IN_EVENT: ReadonlySet<DecisionKind> = new Set(["chooseAction", "placeInfluence", "realign"]);
/** Enough rival answers for any spend of an event's points, one country at a time. */
const MOST_STEPS = 12;

/**
 * The rival's answer to its pending `decisionId` in `state` that spares the rival its own crisis (it never takes one it
 * can avoid), then gives `side` the fewest, then leaves Escalation lowest; null when it has none the engine takes.
 */
function kindestStep(ruleset: Ruleset, state: Guessed, rival: Side, side: Side, decisionId: string): Step | null {
  // An answer with no crisis that leaves Escalation where it was is as kind as any for the count: only the event's own
  // lowering or a turn's end can bring it lower, and those come later in the event either way. Stop there,
  // so a spend by placing costs one engine step a decision, not one per country (think time, #1164).
  const calm: Step["rank"] = [0, 0, state.public.escalation ?? 0];
  let best: Step | null = null;
  for (const value of legalAnswers(ruleset, state, rival)) {
    const applied = apply(ruleset, state, { decisionId, side: rival, value });
    if (!applied.ok) continue;
    const of = (who: Side) =>
      applied.value.events.filter((e) => e.kind === "escalationCrisis" && e.side === who).length;
    const crises = of(side);
    const rank: Step["rank"] = [of(rival), crises, applied.value.state.public.escalation ?? 0];
    if (best === null || before(rank, best.rank)) best = { rank, crises, next: applied.value.state };
    if (!before(calm, best.rank)) return best;
  }
  return best;
}

/**
 * Whether a step still to run in `state` before the next play or lead card may raise Escalation: one of the programs
 * running, a card still in play, a reaction left in force, or an era's event. Without one, only an action of the
 * rival's own can (an intervention, the tech race), and the crisis that makes is the rival's, never `side`'s.
 */
function raiseToCome(ruleset: Ruleset, { public: pub }: Guessed): boolean {
  const raises = (steps: CardDef["effect"]): boolean => escalationOfSteps(steps).up > 0;
  return (
    pub.stack.some((frame) => raises(frame.steps)) ||
    pub.triggers.some((trigger) => raises(trigger.do)) ||
    ruleset.cards.some((card) => pub.inPlay.includes(card.id) && escalationEffect(card).up > 0) ||
    (ruleset.eraEvents ?? []).some((event) => raises(event.effect))
  );
}

/**
 * The crises charged to `side` that the rest of the event in `state` brings whatever the rival does: the rival answers
 * each of its decisions in the event avoiding its own crisis, then sparing `side` one (kindestStep), so
 * a crisis that still comes is the event's own raise (an intervention of `side`'s that left Escalation at 5, then the
 * card's +1). The rival is looked at one answer at a time, not over whole sequences, so the count is a close guess,
 * not a proof. Zero when `side` is to answer next or the rival has no event decision pending.
 */
export function certainEventCrises(ruleset: Ruleset, state: Guessed, side: Side): number {
  if (!raiseToCome(ruleset, state)) return 0;
  const rival: Side = side === "lio" ? "sae" : "lio";
  let current = state;
  let crises = 0;
  for (let n = 0; n < MOST_STEPS && current.public.status.kind === "active"; n++) {
    const decision = pendingFor(current, side) === null ? pendingFor(current, rival) : null;
    if (decision === null || !IN_EVENT.has(decision.kind)) break;
    const step = kindestStep(ruleset, current, rival, side, decision.id);
    if (step === null) break;
    crises += step.crises;
    current = step.next;
  }
  return crises;
}

/**
 * The crises charged to `side` that the rest of the event in `state` may bring if the rival chooses to (the follow-up
 * on #1172's tiers replay: LIO's spend in its Desert Storm card's event intervened in a battleground, Escalation 4 to
 * 5, and the card's +1 was SAE's crisis): 1 when the rival is asked for an action in an event whose card's raise comes
 * after the rival's spends, and the rival's interventions in battlegrounds (rivalCanRaise), stopping short of the
 * rival's own crisis, could bring that raise to the top, as safetyScore counts them before a card is picked. Read from
 * the cards and the board, without trying the rival's answers (think time). 0 otherwise.
 */
export function possibleEventCrises(ruleset: Ruleset, state: Guessed, side: Side): number {
  const rival: Side = side === "lio" ? "sae" : "lio";
  if (pendingFor(state, side) !== null || pendingFor(state, rival)?.kind !== "chooseAction") return 0;
  if (!rivalCanRaise(state.public, side)) return 0;
  const level = state.public.escalation ?? 0;
  for (const frame of state.public.stack) {
    if (frame.kind !== "program" || frame.player !== side || frame.source === undefined) continue;
    const card = ruleset.cards.find((c) => c.id === frame.source);
    const spends = card === undefined ? 0 : rivalSpendsBeforeRaise(card, side);
    if (card === undefined || spends === 0) continue;
    if (Math.min(ESCALATION_MAX - 1, level + spends) + escalationEffect(card).up >= ESCALATION_MAX) return 1;
  }
  return 0;
}
