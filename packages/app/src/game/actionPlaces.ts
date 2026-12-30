// Where each action's button stands on the card in play (playedCard.tsx): a column of its own (handStrip.css), so no
// other action moves when a tech race is offered or not, and nothing ever stands where Tech race does, which goes at one
// tap (playtest round 6). The buttons come in the menu's own order, so the page's order and the keyboard's stay as they
// are; the card is told the column of its first button, its second and so on.
import type { Decision, PointsAction } from "@terminal-dusk/engine";
import type { CSSProperties } from "react";

const COLUMN: Record<Exclude<PointsAction, "pass">, string> = {
  place: "1",
  intervene: "2",
  realign: "3",
  techRace: "4",
};

/** Leaving the points unspent comes only when neither placing nor an intervention is offered, and takes their place. */
const passColumn = (actions: readonly PointsAction[]): string =>
  actions.includes("place") || actions.includes("intervene") ? "5" : "1 / 3";

/** The columns of the action menu's buttons, as settings on the card; undefined when `decision` is no action menu. */
export function actionPlaces(decision: Decision | null): CSSProperties | undefined {
  if (decision === null || !("actions" in decision.options)) return undefined;
  const { actions } = decision.options;
  return Object.fromEntries(
    actions.map((action, i) => [`--action-${i + 1}`, action === "pass" ? passColumn(actions) : COLUMN[action]]),
  );
}
