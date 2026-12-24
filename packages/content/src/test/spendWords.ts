// Test helper: the words a spend's limits need in a card's rules text and player text (#1106, plan step 3b;
// docs/design/cards/deck-plan.md, "Rules-text templates" and "Player-text guidelines"). Built from the step itself and
// the six-region map's names, so a text that names another place, or leaves a limit out, does not match.
import type { Step } from "@terminal-dusk/engine";
import raw from "../../scenarios/six-region-map.json" with { type: "json" };

type SpendStep = Extract<Step, { op: "spendPoints" }>;
/** A spendPoints step in an effect; `places`: its points only place influence, by its own limit or at turn end (#426). */
export type Spend = { step: SpendStep; places: boolean };

const SIDE = { lio: "LIO", sae: "SAE" } as const;
const RIVAL = { lio: "SAE", sae: "LIO" } as const;

/** Every spendPoints step anywhere in `value` (a card's effect), in document order. */
export function spendsIn(value: unknown, atTurnEnd = false): Spend[] {
  if (Array.isArray(value)) return value.flatMap((v) => spendsIn(v, atTurnEnd));
  if (value === null || typeof value !== "object") return [];
  const step = value as Step;
  if (step.op === "spendPoints") return [{ step, places: atTurnEnd || step.placeOnly === true }];
  const inside = atTurnEnd || (step.op === "trigger" && step.hook === "turnEnd");
  return Object.values(value).flatMap((v) => spendsIn(v, inside));
}

const NAMES = new Map([...raw.map.regions, ...raw.map.countries].map(({ id, name }) => [id, name]));

/** A place's name inside a sentence: "The Americas" is "the Americas" there. */
export function nameOf(id: string): string {
  const name = NAMES.get(id);
  if (name === undefined) throw new Error(`the six-region map has no place "${id}"`);
  return name.replace(/^The /, "the ");
}

/** "A", "A or B", "A, B or C". */
const either = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)!}`;

/** What a spend's limits add after what its points are for: " in Europe, at most 1 in each country". Empty for none. */
export function limitWords({ side, in: limit, oncePerCountry, flatCost }: SpendStep): string {
  let words = "";
  if (limit !== undefined) words += ` in ${either(("regions" in limit ? limit.regions : limit.countries).map(nameOf))}`;
  if (oncePerCountry === true) words += ", at most 1 in each country";
  if (flatCost === true) words += `, at no added cost where ${RIVAL[side]} is in control`;
  return words;
}

/** Words the player text has no use for outside an Ops swing: points a side gets are never "extra" or "fewer". */
export const SWING_ONLY = /\bextra\b|\bfewer\b/;
/** Each amount of points a player text names, as "2 points" or "1 more point": exactly the amounts the effect spends. */
export const POINTS_SAID = /\b(\d+) (?:more )?point/g;

/** What the points are for: placing influence, one action for 2 or more, or any actions for 1. */
function useOf({ step, places }: Spend): { rules: string; player: string } {
  if (places) return { rules: "placing influence", player: "for placing influence" };
  if (step.amount > 1) return { rules: "on one action", player: "to use on one action" };
  return { rules: "on actions", player: "to use" };
}

const NAMED = (side: string): string => `(?:${side}|(?:LIO|SAE), then (?:LIO|SAE),|[Ee]ach side)`;
const ROLE =
  "(?:[Tt]hat side|[Ii]ts rival|[Ee]ach side|[Tt]he other(?: side)?|[Tt]he side that [a-z ]+|[Aa] backer|[Ii]t)";

/** Who a player text says a step is for, as a pattern: the side, or both; on a card that asks both sides, a role. */
export const whoSaid = (side: "lio" | "sae", asksBoth: boolean): string => (asksBoth ? ROLE : NAMED(SIDE[side]));

/**
 * How one spend reads, its limits included, as patterns: in the exact rules text, and in the card face's plainer words.
 * A limit's last word ends its clause, so "in Poland" is not said by "in Poland or Ukraine". `asksBoth`: the card
 * asks both sides, so its player text names the spender by role (playerText.test.ts).
 */
export function spendPatterns(spend: Spend, asksBoth: boolean): { rules: RegExp; player: RegExp } {
  const { side, amount } = spend.step;
  const use = useOf(spend);
  const plural = amount === 1 ? "" : "s";
  const end = String.raw`${limitWords(spend.step)}(?=[.;)]|, (?:then|and)\b|$)`;
  const who = whoSaid(side, asksBoth);
  return {
    rules: new RegExp(String.raw`\b${SIDE[side]} spends ${amount} point${plural} ${use.rules}${end}`),
    player: new RegExp(String.raw`\b${who} gets ${amount} (?:more )?point${plural} ${use.player}${end}`),
  };
}
