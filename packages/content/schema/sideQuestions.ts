// A card that asks both sides at once, each its own question (#1106, P1), as AI Compute Race will: its rules text
// says "Each side chooses: LIO: ...? SAE: ...?", and `text.sideAnswers` holds each side's Yes and No lines. The rules
// text stays the only place a question is written. Zod-free, so the screens read the questions with the same code
// the card schema checks them with.

const ASKS = "chooses: ";
const BOTH_FORM = /^LIO: ([^?]+\?) SAE: ([^?]+\?)/;
const BY_SIDE = /^(?:LIO|SAE): /;

export type SideQuestions = { lio: string; sae: string };

/** What follows "chooses: " in a rules text, or "" for a text that asks nothing. */
function asked(rules: string): string {
  const start = rules.indexOf(ASKS);
  return start < 0 ? "" : rules.slice(start + ASKS.length);
}

/** Each side's own question, or undefined for a card that asks one question, or none. */
export function sideQuestions(rules: string): SideQuestions | undefined {
  const hit = BOTH_FORM.exec(asked(rules));
  return hit === null ? undefined : { lio: hit[1]!, sae: hit[2]! };
}

/** How many `choose` steps `value` holds at any depth, and how many of them ask both sides. */
function chooses(value: unknown): { all: number; both: number } {
  const found = { all: 0, both: 0 };
  if (value === null || typeof value !== "object") return found;
  const step = value as { op?: unknown; who?: unknown };
  if (step.op === "choose") return { all: 1, both: step.who === "both" ? 1 : 0 };
  for (const inner of Object.values(value)) {
    const more = chooses(inner);
    found.all += more.all;
    found.both += more.both;
  }
  return found;
}

type Issue = { path: (string | number)[]; message: string };
type Text = { rules: string; answers?: unknown; sideAnswers?: unknown };

const FORM_MESSAGE =
  'A question for each side is written "chooses: LIO: ...? SAE: ...?" in the rules text, LIO\'s first.';

/**
 * Every way a card's or an era event's `effect` and `text` make only half of a question for each side. None for a
 * text that asks one question, or none, and has no `sideAnswers`.
 */
export function sideQuestionIssues(effect: unknown, text: Text): Issue[] {
  const questions = sideQuestions(text.rules);
  const bySide = BY_SIDE.test(asked(text.rules));
  if (text.sideAnswers === undefined && !bySide) return [];
  const issues: Issue[] = [];
  if (questions === undefined) issues.push({ path: ["text", "rules"], message: FORM_MESSAGE });
  else if (text.sideAnswers === undefined) {
    issues.push({
      path: ["text", "sideAnswers"],
      message: "A question for each side needs each side's own Yes and No lines, in sideAnswers.",
    });
  }
  if (text.sideAnswers !== undefined && text.answers !== undefined) {
    issues.push({ path: ["text", "sideAnswers"], message: "A card has answers or sideAnswers, not both." });
  }
  const { all, both } = chooses(effect);
  if (all !== 1 || both !== 1) {
    issues.push({
      path: ["effect"],
      message: "A question for each side needs exactly one question in the effect, asked to both sides.",
    });
  }
  return issues;
}
