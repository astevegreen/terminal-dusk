// The schema of an era's event (docs/architecture.md, section 4, "Era events"): one file in packages/content/eraEvents/.
// It happens by itself when its era starts and is no card, so it has no side and no ops, and lives apart from the cards:
// nothing that lists or counts the cards meets it. The engine's eraEventChecks.ts refuses the same steps.
import type { Step } from "@terminal-dusk/engine";
import "./zodSetup.ts";
import * as z from "zod";
import { cardText, stepSchema } from "./card.ts";
import { sideQuestionIssues } from "./sideQuestions.ts";

const name = z.string().min(1);

/** Why an era's event can't hold `step` itself, or null: nobody plays it, so it takes only steps that need no player. */
function needsPlayer(step: Step): string | null {
  switch (step.op) {
    case "if":
      return step.cond.op === "playedBy" ? "Nobody plays an era's event, so it can't ask which side played it." : null;
    case "escalate":
      return step.by > 0
        ? "Nobody plays an era's event, so it can't raise Escalation: no side could have caused it."
        : null;
    case "choose":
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
      return `Nobody plays an era's event, so it can't have a ${step.op} step.`;
  }
}

type Refused = { path: (string | number)[]; message: string };

/** Every step in `steps`, at any depth, that an era's event can't hold: its path and why. */
const refusedSteps = (steps: readonly Step[], path: (string | number)[]): Refused[] =>
  steps.flatMap((step, i) => {
    const here = [...path, i];
    const message = needsPlayer(step);
    if (message !== null) return [{ path: here, message }];
    if (step.op === "forEach") return refusedSteps(step.do, [...here, "do"]);
    if (step.op !== "if") return [];
    return [...refusedSteps(step.then, [...here, "then"]), ...refusedSteps(step.else ?? [], [...here, "else"])];
  });

/** One era event file. Its id is written as a card's is, and no card may have it (createGame checks). */
export const eraEventSchema = z
  .strictObject({
    id: name,
    era: name,
    effect: z.array(stepSchema).min(1, { error: "An era's event does something: at least one step." }),
    text: cardText,
  })
  .check((ctx) => {
    const refused = refusedSteps(ctx.value.effect, ["effect"]);
    for (const { path, message } of [...refused, ...sideQuestionIssues(ctx.value.effect, ctx.value.text)]) {
      ctx.issues.push({ code: "custom", input: ctx.value, path, message });
    }
  });

/** An era's event as it reads from its file. */
export type EraEvent = z.output<typeof eraEventSchema>;
