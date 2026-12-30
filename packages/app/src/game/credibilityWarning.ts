// The warning before a side's last card of a turn that it is still short of Credibility's points (27 Dec 2026 playtest,
// number 9; docs/design/map-and-points.md, "Escalation": Credibility), in every game, the tutorial's included: how many
// points are missing and what falling short costs; and, when no country is open any more, that the step will be lost as
// things stand. A card with too few points gets the first: its event, or a play after it, may still give more. Worked out
// from the player's own frame with the engine's own helpers; it decides no rule. In the tutorial's coached turn it stays
// quiet while the coach leaves no intervention to choose, as following the coach costs nothing (tutorialMatch.ts).
import type { Decision, Side } from "@terminal-dusk/engine";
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

/**
 * The warning for the player whose decision waits in `frame`, or null when there is nothing to warn of. `noIntervention`:
 * the tutorial's coach leaves none to choose now, so the side owes nothing unless it passed up a country earlier.
 */
export function credibilityWarning({ decision, view, viewer }: Frame, noIntervention = false): string | null {
  if (decision === null || viewer === "spectator" || decision.side !== viewer) return null;
  const { opening, credibilityTurn, map } = view.public;
  const inHand = CARD_IN_HAND.get(decision.kind);
  if (opening !== undefined || inHand === undefined) return null;
  const after = playsAfter(view, viewer, inHand);
  if (after === "more") return null;
  const owed = credibilityOwed(view, viewer);
  if (owed === 0 || credibilityTurn?.excused.includes(viewer)) return null;
  const noChance = credibilityTurn !== undefined && !credibilityTurn.target.includes(viewer);
  if (noIntervention && noChance) return null;
  const loss = `${SIDE_NAME[viewer === "lio" ? "sae" : "lio"]} gains ${count(map?.credibility?.gap ?? 0, "step")}`;
  const lost = `As things stand, ${loss} (Credibility): ${count(owed, "more intervention point")} owed`;
  if (interveneTargets(view.public, viewer).length === 0) {
    // With no country open at any of its answers this turn, the side owes nothing (credibility.ts, noTarget).
    return noChance ? null : `${lost}, no country open.`;
  }
  const last = after === "extra" ? "This card and the extra play are your last" : "Last card";
  return `${last}: spend ${count(owed, "more point")} on interventions, or ${loss} (Credibility).`;
}
