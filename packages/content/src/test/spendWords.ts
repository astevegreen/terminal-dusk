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
function nameOf(id: string): string {
  const name = NAMES.get(id);
  if (name === undefined) throw new Error(`the six-region map has no place "${id}"`);
  return name.replace(/^The /, "the ");
}

/** "A", "A or B", "A, B or C". */
const either = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)!}`;

/** What a spend's limits add after what its points are for: " in Europe, at most 1 in each country". Empty for none. */
export function limitWords(step: SpendStep): string {
  const places = step.in === undefined ? [] : "regions" in step.in ? step.in.regions : step.in.countries;
  return [
    places.length === 0 ? "" : ` in ${either(places.map(nameOf))}`,
    step.oncePerCountry === true ? ", at most 1 in each country" : "",
    step.flatCost === true ? `, at no extra cost where ${RIVAL[step.side]} is in control` : "",
  ].join("");
}

const points = (n: number): string => (n === 1 ? "1 point" : `${n} points`);
/** The two texts for one spend: the exact rules text, and the card face's plainer words. */
export function spendWords({ step, places }: Spend): { rules: string; player: string } {
  const { side, amount } = step;
  const limits = limitWords(step);
  const many = amount > 1;
  const rulesUse = places ? "placing influence" : many ? "on one action" : "on actions";
  const playerUse = places ? "for placing influence" : many ? "to use on one action" : "to use";
  return {
    rules: `${SIDE[side]} spends ${points(amount)} ${rulesUse}${limits}`,
    player: `${SIDE[side]} gets ${points(amount)} ${playerUse}${limits}`,
  };
}
