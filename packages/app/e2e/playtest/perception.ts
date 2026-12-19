// The perception check: what the tester said in the debrief about where they stopped ("where_i_stopped": turn, era,
// who was ahead, score, Escalation) against the state logged there, so a complaint that comes from misreading the
// screen shows up as one.
import { readFileSync } from "node:fs";
import type { Truth } from "./signals.ts";

export type FieldCheck = { said: unknown; actual: unknown; match: boolean | null };
export type Perception = {
  fields: Record<string, FieldCheck>;
  answered: number;
  correct: number;
  goal: unknown;
};

type EraEntry = { id: string; label: string; name?: string };
const NUMBER_WORDS: Record<string, string[]> = { "1": ["one", "i"], "2": ["two", "ii"], "3": ["three", "iii"] };
const FILLER = new Set(["the", "era", "cards"]);

/** The words that name each era: its number (as digits, word and numeral) and the words of its label and name, so
 *  "Era 2" and "the shock" both match era-2, and "future" the 2025-2027 game's era (#1238). */
export function eraWords(eras: readonly EraEntry[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const era of eras) {
    const n = /\d+/.exec(era.label)?.[0];
    const named = `${era.label} ${era.name ?? ""}`.toLowerCase().match(/[a-z]+/g) ?? [];
    const words = [...(n ? [n, ...(NUMBER_WORDS[n] ?? [])] : []), ...named.filter((w) => !FILLER.has(w))];
    out[era.id] = [...new Set(words)];
  }
  return out;
}

const ERAS_FILE = new URL("../../../content/eras/eras.json", import.meta.url);
const ERA_WORDS = eraWords((JSON.parse(readFileSync(ERAS_FILE, "utf8")) as { eras: EraEntry[] }).eras);

/** An answer as text: a string as it is, a number or yes/no written out, anything else (an object, nothing) empty. */
function answerText(said: unknown): string {
  if (typeof said === "string") return said;
  return typeof said === "number" || typeof said === "boolean" ? String(said) : "";
}

const unknownAnswer = (said: unknown): boolean =>
  said === undefined ||
  said === null ||
  said === "" ||
  /^(unknown|not sure|don'?t know|\?)$/i.test(answerText(said).trim());

/** The first whole number in an answer ("turn 3 of 3" is 3, "-4" is -4), or null. */
export function firstNumber(said: unknown): number | null {
  if (typeof said === "number") return Number.isFinite(said) ? Math.round(said) : null;
  const m = /-?\d+/.exec(answerText(said));
  return m ? Number(m[0]) : null;
}

/** Who led, from the human's side: the score track runs from -end (LIO's end) to +end (SAE's). */
export function whoWasAhead(score: number, side: "lio" | "sae"): "me" | "them" | "even" {
  if (score === 0) return "even";
  const leader = score < 0 ? "lio" : "sae";
  return leader === side ? "me" : "them";
}

/** A tester's "who_was_ahead" in the same three words, or null when it is none of them. */
export function aheadWord(said: unknown): "me" | "them" | "even" | null {
  const s = answerText(said).toLowerCase();
  if (/\b(even|tied?|level|neither|nobody|no one|draw)\b/.test(s)) return "even";
  if (/\b(them|they|ai|opponent|computer|enemy|rival|other side)\b/.test(s)) return "them";
  if (/\b(me|i|us|we|mine|my side|myself)\b/.test(s)) return "me";
  return null;
}

function eraMatch(said: unknown, era: string | null | undefined): boolean | null {
  const words = era ? ERA_WORDS[era] : undefined;
  if (!words) return null;
  const tokens =
    answerText(said)
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? [];
  const others = new Set(
    Object.entries(ERA_WORDS)
      .filter(([id]) => id !== era)
      .flatMap(([, w]) => w),
  );
  if (tokens.some((t) => words.includes(t) && t !== "i")) return true;
  return tokens.some((t) => others.has(t) && t !== "i") ? false : null;
}

/** The tester's beliefs about where they stopped against the logged state there: one entry per field they answered. */
export function comparePerception(perceived: unknown, truth: Truth | null | undefined): Perception | null {
  if (!perceived || typeof perceived !== "object" || !truth?.inGame) return null;
  const said = perceived as Record<string, unknown>;
  const fields: Record<string, FieldCheck> = {};
  const check = (field: string, actual: unknown, match: (s: unknown) => boolean | null): void => {
    const s = said[field];
    fields[field] = unknownAnswer(s) ? { said: null, actual, match: null } : { said: s, actual, match: match(s) };
  };
  const numeric =
    (actual: number | null | undefined, close: number, abs = false) =>
    (s: unknown) => {
      const n = firstNumber(s);
      if (n === null || typeof actual !== "number") return null;
      return Math.abs((abs ? Math.abs(n) : n) - (abs ? Math.abs(actual) : actual)) <= close;
    };
  check("turn", truth.turn, numeric(truth.turn, 0));
  check("era", truth.era, (s) => eraMatch(s, truth.era));
  check("escalation", truth.escalation, numeric(truth.escalation, 0));
  if (typeof truth.score === "number") {
    check("score", truth.score, numeric(truth.score, 1, true));
    if (truth.side) {
      const actual = whoWasAhead(truth.score, truth.side);
      check("who_was_ahead", actual, (s) => {
        const w = aheadWord(s);
        return w === null ? null : w === actual;
      });
    }
  }
  const answered = Object.values(fields).filter((v) => v.match !== null);
  return {
    fields,
    answered: answered.length,
    correct: answered.filter((v) => v.match).length,
    goal: said["trying_to"] ?? null,
  };
}
