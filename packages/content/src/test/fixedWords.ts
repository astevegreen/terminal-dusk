// Test helper: what is wrong with how a card says its fixed changes of influence (#1106, plan step 3c;
// docs/design/cards/deck-plan.md, "Rules-text templates" and "Player-text guidelines"). The exact rules text has one
// form per step; the player text has the approved cards' shorter forms, which fixedSaid.ts reads and branches.ts ties
// to the effect.
import type { Step } from "@terminal-dusk/engine";
import { placedIn, wrongClaims } from "./branches.ts";
import { changeOf, changesSaid } from "./fixedSaid.ts";
import { wrongPhrases } from "./phrases.ts";
import { nameOf } from "./spendWords.ts";

export type FixedStep = Extract<Step, { op: "addInfluence" | "removeInfluence" }>;
export type Texts = { id: string; effect: unknown; text: { rules: string; playerText?: string | undefined } };
const SIDE = { lio: "LIO", sae: "SAE" } as const;
type IfStep = Extract<Step, { op: "if" }>;

/** Whether `step` is a fixed change of influence. */
export const isFixed = (step: Step): step is FixedStep => step.op === "addInfluence" || step.op === "removeInfluence";

/** Words only a fixed step uses in a rules text. */
const RULES_CLAIM = /\b(?:add|remove) \d+ (?:LIO |SAE )?influence\b/i;

/** How one fixed step reads in the exact rules text. */
function rulesPattern({ op, side, country, amount }: FixedStep): RegExp {
  const words =
    op === "addInfluence"
      ? `[Aa]dd ${amount} ${SIDE[side]} influence in`
      : `[Rr]emove ${amount} ${SIDE[side]} influence from`;
  return new RegExp(String.raw`\b${words} ${nameOf(country)}(?=[.;,)]| and |$)`);
}

/** The player text without "add 1 if X is lasting" for each step that adds to a number drawn: it changes no influence. */
function withoutDrawBonus(effect: readonly Step[], playerText: string): string {
  const bonuses = placedIn(effect, (step): step is Extract<Step, { op: "addToNumber" }> => step.op === "addToNumber");
  return bonuses.reduce(
    (rest, { step }) => rest.replace(new RegExp(String.raw`\badd ${step.amount} if [A-Z][^.]*? is lasting(?=\.)`), ""),
    playerText,
  );
}

/**
 * The changes and the player text without "(5 if Korean Crisis is lasting)" for each change the effect makes in another
 * size under that tag: "adds 4 influence in North Korea (5 if ... is lasting)". The bracket then stands for the tag's
 * step, so only the bracket's own side, country, amounts and tag pass.
 */
function withoutTaggedAmounts(effect: readonly Step[], playerText: string) {
  const tagged = placedIn(effect, (step): step is IfStep => step.op === "if" && step.cond.op === "has");
  let rest = playerText;
  const said = new Set<Step>();
  for (const { step } of tagged) {
    const [then, otherwise] = [step.then[0], step.else?.[0]];
    if (step.cond.op !== "has" || step.then.length !== 1 || step.else?.length !== 1) continue;
    if (then?.op !== "addInfluence" || otherwise?.op !== "addInfluence") continue;
    if (then.side !== otherwise.side || then.country !== otherwise.country) continue;
    const plain = `adds ${otherwise.amount} influence in ${nameOf(then.country)}`;
    const bracket = ` (${then.amount} if ${step.cond.marker} is lasting)`;
    if (!rest.includes(plain + bracket)) continue;
    rest = rest.replace(plain + bracket, plain);
    said.add(then);
  }
  return { rest, said };
}

/**
 * What is wrong with `card`'s two texts: "rules: missing" or "player: missing" for each change of the effect a text
 * lacks, and "rules: false" or "player: false" once for a text that says one the effect lacks, or one that can't be read.
 */
export function wrongFixed({ effect, text }: Texts): string[] {
  const placed = placedIn(effect as Step[], isFixed);
  const patterns = placed.map(({ step }) => rulesPattern(step));
  const bracketed = withoutTaggedAmounts(effect as Step[], text.playerText ?? "");
  const made = placed
    .filter(({ step }) => !bracketed.said.has(step))
    .map(({ step: { op, side, country, amount }, path }) => {
      return { side, what: changeOf(nameOf(country), op === "addInfluence" ? amount : -amount), path };
    });
  const { said, unread } = changesSaid(withoutDrawBonus(effect as Step[], bracketed.rest));
  return [
    ...wrongPhrases(text.rules, patterns, RULES_CLAIM).map((wrong) => `rules: ${wrong}`),
    ...wrongClaims(said, made, unread).map((wrong) => `player: ${wrong}`),
  ];
}
