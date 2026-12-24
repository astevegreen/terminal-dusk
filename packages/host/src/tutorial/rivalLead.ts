// The card the lesson has SAE lead on turn 1 (#1106; docs/design/tutorial.md, "Cards dealt first"): the answer to use
// in place of the AI's, read from SAE's own view.
import type { Lesson } from "@terminal-dusk/content";
import type { AnswerValue, PlayerView } from "@terminal-dusk/engine";

/** SAE's scripted answer to the decision waiting in `view`, its own, or null where the lesson leaves it to the AI. */
export function rivalLeadAnswer(lesson: Lesson, view: PlayerView): AnswerValue | null {
  const card = lesson.rivalLead;
  // On turn 1 a chooseCard is only ever the lead card's pick.
  const picking = view.public.pending.some((d) => d.side === "sae" && d.kind === "chooseCard");
  if (card === undefined || view.public.turn !== 1 || !picking || !view.mine?.hand.includes(card)) return null;
  return { kind: "chooseCard", card };
}
