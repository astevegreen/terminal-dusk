// The warning before a side's last card of a turn that it is still short of Credibility's points (27 Dec 2026 playtest,
// number 9; docs/design/map-and-points.md, "Escalation": Credibility), in every game, the tutorial's included: how many
// points are missing and what falling short costs; and, when no country is open any more but the step will still be
// lost, that instead. Worked out from the frame's public state with the engine's own helpers; it decides no rule.
import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { credibilityOwed, interveneTargets } from "@terminal-dusk/host/first-deck";
import { SIDE_NAME } from "../displayText.ts";

/** The decisions of a card's play before its points have gone to one action. */
const STILL_CHOOSING: ReadonlySet<Decision["kind"]> = new Set(["playCardAs", "rivalEventOrder", "chooseAction"]);

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

/** The warning for the player whose decision waits in `frame`, or null when there is nothing to warn of. */
export function credibilityWarning({ decision, view, viewer }: Frame): string | null {
  if (decision === null || viewer === "spectator" || decision.side !== viewer) return null;
  const { opening, playsMade, playsPerTurn, credibilityTurn, map } = view.public;
  if (opening !== undefined || !STILL_CHOOSING.has(decision.kind)) return null;
  // LIO and SAE play in turn, SAE last; a play is counted once its card is played, before its points are spent.
  if (playsMade < 2 * playsPerTurn - (viewer === "lio" ? 2 : 1)) return null;
  const owed = credibilityOwed(view, viewer);
  if (owed === 0 || credibilityTurn?.excused.includes(viewer)) return null;
  const loss = `${SIDE_NAME[viewer === "lio" ? "sae" : "lio"]} gains ${count(map?.credibility?.gap ?? 0, "step")}`;
  if (interveneTargets(view.public, viewer).length > 0)
    return `Last card this turn: spend ${owed} more ${owed === 1 ? "point" : "points"} on interventions, or ${loss} (Credibility).`;
  // With no country open at any of its answers this turn, the side owes nothing (credibility.ts, noTarget).
  if (credibilityTurn !== undefined && !credibilityTurn.target.includes(viewer)) return null;
  return `As things stand, ${loss} at the turn's end: you are ${count(owed, "intervention point")} short, and no country is open.`;
}
