// Which cards a side has not seen yet, and what a card does to Escalation. Reads only the view and the ruleset.
import type { CardDef, CardId, PlayerView, Ruleset, Side, Step } from "@terminal-dusk/engine";
import { otherSide } from "./evaluate.ts";

/**
 * The cards the viewer can see: its hand, the ones in play, discarded or removed from the game, and its own
 * unrevealed picks.
 */
export function seenCards(view: PlayerView): Set<CardId> {
  const seen = new Set<CardId>([
    ...(view.mine?.hand ?? []),
    ...view.public.inPlay,
    ...view.public.discard,
    ...view.public.removed,
  ]);
  for (const pick of view.mine?.picks ?? []) {
    if (pick.value.kind === "chooseCard" || pick.value.kind === "playCardAs") seen.add(pick.value.card);
  }
  return seen;
}

/** How many cards the viewer cannot see: the draw pile and every hand but its own. */
function hiddenCount(view: PlayerView): number {
  return view.counts.deck + view.counts.hands.lio + view.counts.hands.sae - (view.mine?.hand.length ?? 0);
}

/**
 * Whether `card`'s era has started (A3, #1162): the eras run in the map's battleground-list order and `public.era` is
 * the current one, so an era at or before it has dealt its cards. Null when the era is not on the list (or there is
 * no map), so nothing is known.
 */
function eraStarted(view: PlayerView, card: CardDef): boolean | null {
  const lists = view.public.map?.battlegrounds;
  const at = lists?.findIndex((l) => l.era === card.era) ?? -1;
  const now = lists?.findIndex((l) => l.era === view.public.era) ?? -1;
  return at < 0 || now < 0 ? null : at <= now;
}

/**
 * The cards the viewer has not seen (not in its hand, in play, discarded, removed or among its own picks) that can be
 * in the game: those of eras already started (eraStarted). When those are too few to fill the places the viewer cannot
 * see, the cards of eras it cannot place join them, and then every unseen card, so a guess can always be dealt.
 */
export function unseenCards(ruleset: Ruleset, view: PlayerView): CardDef[] {
  const seen = seenCards(view);
  const unseen = ruleset.cards.filter((card) => !seen.has(card.id));
  const need = hiddenCount(view);
  const started = unseen.filter((card) => eraStarted(view, card) === true);
  if (started.length >= need) return started;
  const placed = unseen.filter((card) => eraStarted(view, card) !== false);
  return placed.length >= need ? placed : unseen;
}

/** How far the steps move Escalation in the worst case: up (a raise) and down (a lower), both 0 or more. */
export function escalationOfSteps(steps: readonly Step[]): { up: number; down: number } {
  let up = 0;
  let down = 0;
  for (const step of steps) {
    const inner = innerEscalation(step);
    if (step.op === "escalate") {
      if (step.by > 0) up += step.by;
      else down -= step.by;
    }
    up += inner.up;
    down += inner.down;
  }
  return { up, down };
}

/** How far the steps nested in `step` (an if's branches, a forEach's or a trigger's steps) move Escalation. */
function innerEscalation(step: Step): { up: number; down: number } {
  if (step.op === "if") return bigger(escalationOfSteps(step.then), escalationOfSteps(step.else ?? []));
  if (step.op === "forEach" || step.op === "trigger") return escalationOfSteps(step.do);
  return { up: 0, down: 0 };
}

const bigger = (a: { up: number; down: number }, b: { up: number; down: number }) => ({
  up: Math.max(a.up, b.up),
  down: Math.min(a.down, b.down),
});

/** Each card's escalationEffect, read from its steps once: card data never changes, and every look asks for it often. */
const effects = new WeakMap<CardDef, { up: number; down: number }>();

/** What the card's event adds to Escalation at most (`up`) and takes off at least (`down`). */
export function escalationEffect(card: CardDef): { up: number; down: number } {
  let effect = effects.get(card);
  if (effect === undefined) {
    effect = escalationOfSteps(card.effect);
    effects.set(card, effect);
  }
  return effect;
}

/**
 * Walks `steps` with `spent` spends by `rival` already made: `spent` after them, and `before`, the most spends made
 * ahead of a raise of Escalation (-1 with no raise). An `if` takes its worse branch, a `forEach` body counts once, and
 * a trigger's steps run later, so they count for neither.
 */
function spendsOfSteps(steps: readonly Step[], rival: Side, spent: number): { spent: number; before: number } {
  let before = -1;
  for (const step of steps) {
    if (step.op === "spendPoints" && step.side === rival && step.placeOnly !== true) spent++;
    else if (step.op === "escalate" && step.by > 0) before = Math.max(before, spent);
    else if (step.op === "if" || step.op === "forEach") {
      const branches = step.op === "if" ? [step.then, step.else ?? []] : [step.do];
      const walked = branches.map((branch) => spendsOfSteps(branch, rival, spent));
      before = Math.max(before, ...walked.map((w) => w.before));
      spent = Math.max(...walked.map((w) => w.spent));
    }
  }
  return { spent, before };
}

/**
 * How many times, at most, the rival of `player` (the side whose pick or play runs the card's event) spends points
 * in the event before it raises Escalation: 0 when it never does or the event raises nothing. Each spend is one
 * action (#316), so it can raise Escalation by at most 1, with an intervention in a battleground (#910); one that only
 * places influence never does.
 */
export function rivalSpendsBeforeRaise(card: CardDef, player: Side): number {
  return Math.max(0, spendsOfSteps(card.effect, otherSide(player), 0).before);
}
