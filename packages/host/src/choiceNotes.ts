// What a country's choice costs or needs, shown on the map before the tap (owner, 24 Dec 2026): 2 points per influence
// where the rival controls the country, and for an intervention the Contingency draw it needs and whether it would be
// the side's own crisis. Worked out from the frame's public part by the engine's own helpers, like unavailable.ts, so the
// app works out no rule itself.
import { interventionPreview, placementCost } from "@terminal-dusk/engine";
import type { AnswerValue } from "@terminal-dusk/engine";
import { flatCostOf } from "./flatCost.ts";
import type { Frame } from "./types.ts";

/** A choice's note: `mark`, two or three characters in the country's box; `says`, the same in a whole phrase; `crisis`, it would
 *  cause one (its mark ends in "!"). */
export type ChoiceNote = { mark: string; says: string; crisis?: true };

export type NoteOf = (answer: AnswerValue) => ChoiceNote | null;

/** The draw an intervention needs, as the map and a reader say it. */
function drawNote(draw: number | null): ChoiceNote {
  if (draw === null) return { mark: "no", says: "No draw is high enough" };
  if (draw === 1) return { mark: "1+", says: "Any draw works" };
  return { mark: `${draw}+`, says: `Needs a draw of ${draw} or more` };
}

/** The note on each answer to the frame's decision; null for an answer that needs none. */
export function choiceNotesIn(frame: Frame): NoteOf {
  const decision = frame.decision;
  const state = frame.view.public;
  return (answer) => {
    if (decision === null || answer.kind !== decision.kind) return null;
    if (answer.kind === "placeInfluence")
      return placementCost(state, decision.side, answer.country, flatCostOf(decision)) === 2
        ? { mark: "×2", says: "Costs 2 points: your rival controls it" }
        : null;
    if (answer.kind !== "chooseAction" || answer.action !== "intervene" || !("actions" in decision.options))
      return null;
    const { draw, crisis } = interventionPreview(state, decision.side, answer.country, decision.options.points);
    const note = drawNote(draw);
    return crisis
      ? { mark: `${note.mark}!`, says: `${note.says}. Causes a crisis, and you pay for it`, crisis: true }
      : note;
  };
}
