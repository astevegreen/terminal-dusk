// Test helper: what is wrong with how a card says its fixed changes of influence (#1106, plan step 3c;
// docs/design/cards/deck-plan.md, "Rules-text templates" and "Player-text guidelines"). The exact rules text has one
// form per step; the player text has the approved cards' shorter forms, which fixedSaid.ts reads.
import type { Step } from "@terminal-dusk/engine";
import { changesSaid, UNREAD } from "./fixedSaid.ts";
import type { SaidChange } from "./fixedSaid.ts";
import { wrongPhrases } from "./phrases.ts";
import { nameOf } from "./spendWords.ts";

export type FixedStep = Extract<Step, { op: "addInfluence" | "removeInfluence" }>;
export type Texts = { id: string; effect: unknown; text: { rules: string; playerText?: string | undefined } };
const SIDE = { lio: "LIO", sae: "SAE" } as const;

/** Every fixed step anywhere in `value` (a card's effect), in document order. */
export function fixedIn(value: unknown): FixedStep[] {
  if (Array.isArray(value)) return value.flatMap(fixedIn);
  if (value === null || typeof value !== "object") return [];
  const step = value as Step;
  if (step.op === "addInfluence" || step.op === "removeInfluence") return [step];
  return Object.values(value).flatMap(fixedIn);
}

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

/**
 * What is wrong with `card`'s two texts: "rules: missing" or "player: missing" for each change of the effect a text
 * lacks, and "rules: false" or "player: false" once for a text that says one the effect lacks, or one that can't be read.
 */
export function wrongFixed({ effect, text }: Texts): string[] {
  const steps = fixedIn(effect);
  const rules = wrongPhrases(text.rules, steps.map(rulesPattern), RULES_CLAIM);
  const json = JSON.stringify(effect);
  const roles = { asksBoth: json.includes('"who":"both"'), byPlayer: json.includes('"op":"playedBy"') };
  const { said, rest } = changesSaid(text.playerText ?? "", roles);
  const unmatched: SaidChange[] = [...said];
  const player: string[] = [];
  for (const { op, side, country, amount } of steps) {
    const change = op === "addInfluence" ? amount : -amount;
    const at = unmatched.findIndex((s) => s.side === side && s.country === nameOf(country) && s.change === change);
    if (at < 0) player.push("missing");
    else unmatched.splice(at, 1);
  }
  if (unmatched.length > 0 || UNREAD.test(rest)) player.push("false");
  return [...rules.map((wrong) => `rules: ${wrong}`), ...player.map((wrong) => `player: ${wrong}`)];
}
