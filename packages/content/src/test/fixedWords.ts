// Test helper: the words a card's fixed changes need in its rules text and player text (#1106, plan steps 3c and 3d;
// docs/design/cards/deck-plan.md, "Rules-text templates" and "Player-text guidelines"). Built from the step itself and
// the six-region map's names, so a text with another side, amount or place does not match.
import type { Step } from "@terminal-dusk/engine";
import { nameOf, whoSaid } from "./spendWords.ts";

export type FixedStep = Extract<Step, { op: "addInfluence" | "removeInfluence" }>;
const SIDE = { lio: "LIO", sae: "SAE" } as const;

/** Every fixed step anywhere in `value` (a card's effect), in document order. */
export function fixedIn(value: unknown): FixedStep[] {
  if (Array.isArray(value)) return value.flatMap(fixedIn);
  if (value === null || typeof value !== "object") return [];
  const step = value as Step;
  if (step.op === "addInfluence" || step.op === "removeInfluence") return [step];
  return Object.values(value).flatMap(fixedIn);
}

/** Words only a fixed step uses, in a rules text and in a player text. */
export const FIXED_CLAIMS = {
  rules: /\b(?:add|remove) \d+ (?:LIO |SAE )?influence\b/i,
  player: /\b(?:gains?|loses?) \d+ influence\b/i,
};

/**
 * How one fixed step reads, as patterns: in the exact rules text, and in the card face's plainer words. `asksBoth`:
 * the card asks both sides, so its player text may name the side by role.
 */
export function fixedPatterns(step: FixedStep, asksBoth: boolean): { rules: RegExp; player: RegExp } {
  const { side, amount } = step;
  const adds = step.op === "addInfluence";
  const place = `${nameOf(step.country)}(?=[.;,)]| and |$)`;
  const who = asksBoth ? `(?:${SIDE[side]}|${whoSaid(side, true)})` : whoSaid(side, false);
  return {
    rules: new RegExp(
      adds
        ? String.raw`\b[Aa]dd ${amount} ${SIDE[side]} influence in ${place}`
        : String.raw`\b[Rr]emove ${amount} ${SIDE[side]} influence from ${place}`,
    ),
    player: new RegExp(String.raw`\b${who} ${adds ? "gains" : "loses"} ${amount} influence in ${place}`),
  };
}
