// The warning before a side's last card of a turn that it is still short of Credibility's points (27 Dec 2026 playtest,
// number 9; docs/design/map-and-points.md, "Escalation": Credibility), in every game, the tutorial's included: how many
// points are missing and what falling short costs; and, when the step will be lost whatever the card does (no country is
// open any more, or it has too few points), that instead. Worked out from the player's own frame with the engine's own
// helpers; it decides no rule.
import type { Decision, PublicState, Side, Step } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { credibilityOwed, interveneTargets } from "@terminal-dusk/host/first-deck";
import { SIDE_NAME } from "../displayText.ts";
import { holder } from "./techRace.ts";

/** The decisions of a card's play before its points have gone to one action, and whether its card is still in hand. */
const CARD_IN_HAND: ReadonlyMap<Decision["kind"], boolean> = new Map([
  ["playCardAs", true],
  ["extraPlay", true],
  ["rivalEventOrder", false],
  ["chooseAction", false],
]);

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What is left of the turn for `side` after the card it is playing: another ordinary play, only Hypersonics' extra one, or none. */
function playsAfter(view: Frame["view"], side: Side, inHand: boolean): "more" | "extra" | "none" {
  const { playsMade, playsPerTurn, map, techRace } = view.public;
  // A side with no card left passes the rest of its plays. A view without the hand counts as one with cards.
  const held = inHand ? 1 : 0;
  const cards = view.mine === null ? 1 : view.mine.hand.length - held;
  if (cards <= 0) return "none";
  // LIO and SAE play in turn, SAE last; a play is counted once its card has left the hand.
  const before = 2 * playsPerTurn - (side === "lio" ? 2 : 1);
  if (playsMade < before + 1 - held) return "more";
  const step = map?.techRace?.escalateAt;
  const extra = step !== undefined && techRace !== undefined && techRace.extraPlay === undefined;
  return extra && holder(techRace.marker, step) === side ? "extra" : "none";
}

/** Whether one of `steps`, or of the steps inside them, may give `side` points it can intervene with. */
const givesPoints = (steps: readonly Step[], side: Side): boolean =>
  steps.some((step) => {
    if (step.op === "spendPoints") return step.side === side && step.placeOnly !== true;
    if (step.op === "if") return givesPoints([...step.then, ...(step.else ?? [])], side);
    return step.op === "forEach" && givesPoints(step.do, side);
  });

/** Whether `side` may get more points this turn after those it spends now: from the card in play (a rival's gives the
 *  event's and its own, in either order), or from a card in force that acts once a card is played. */
const pointsToCome = ({ stack, triggers }: PublicState, side: Side): boolean =>
  triggers.some((trigger) => trigger.hook === "cardPlayed" && givesPoints(trigger.do, side)) ||
  stack.some((block) => {
    const again = block.kind === "forEach" && block.index < block.items.length - 1;
    return givesPoints(again ? block.steps : block.steps.slice(block.next + 1), side);
  });

/** The warning for the player whose decision waits in `frame`, or null when there is nothing to warn of. */
export function credibilityWarning({ decision, view, viewer }: Frame): string | null {
  if (decision === null || viewer === "spectator" || decision.side !== viewer) return null;
  const { opening, credibilityTurn, map } = view.public;
  const inHand = CARD_IN_HAND.get(decision.kind);
  if (opening !== undefined || inHand === undefined) return null;
  const after = playsAfter(view, viewer, inHand);
  if (after === "more") return null;
  const owed = credibilityOwed(view, viewer);
  if (owed === 0 || credibilityTurn?.excused.includes(viewer)) return null;
  const loss = `${SIDE_NAME[viewer === "lio" ? "sae" : "lio"]} gains ${count(map?.credibility?.gap ?? 0, "step")}`;
  const lost = `As things stand, ${loss} (Credibility): ${count(owed, "more intervention point")} owed`;
  if (interveneTargets(view.public, viewer).length === 0) {
    // With no country open at any of its answers this turn, the side owes nothing (credibility.ts, noTarget).
    return credibilityTurn !== undefined && !credibilityTurn.target.includes(viewer)
      ? null
      : `${lost}, no country open.`;
  }
  if (after === "none" && decision.kind === "chooseAction" && !pointsToCome(view.public, viewer)) {
    const { points } = decision.options as { points: number };
    if (points < owed) return `${lost}, only ${points} to spend.`;
  }
  const last = after === "extra" ? "This card and the extra play are your last" : "Last card";
  return `${last}: spend ${count(owed, "more point")} on interventions, or ${loss} (Credibility).`;
}
