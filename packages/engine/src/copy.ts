import type { GameState } from "./types.ts";

// State is plain JSON, so a copy that walks it shares nothing with the original. It gives exactly what a JSON round
// trip gives (JSON.parse(JSON.stringify(value))), about three times faster: `apply` copies the whole state on every
// answer, and the AI's look-ahead applies thousands of answers per decision (#1035).
// - an object keeps its keys in the same order, and drops a key whose value is undefined, a function or a symbol;
// - in an array those become null, as do NaN and the infinities anywhere, and -0 becomes 0.
// Values JSON refuses (a bigint, a cycle) or a bare undefined at the top are not engine data (integers only, hard
// rule 5); here they are returned or overflow instead of throwing JSON's own error.
export const copyJson = <T>(value: T): T => copyValue(value) as T;

/**
 * A working copy of a whole state for `apply` to edit (#1202): copyJson's copy of every part but the fixed map
 * (`public.map`), the influence list (`public.influence`) and the steps of the programs running and the reactions
 * waiting (a stack frame's `steps`, a trigger's `do`), which the copy shares with `state`. Nothing writes the
 * map after createGame builds it, a change of influence always puts a new list in its place (influence.ts), and steps
 * are only read: a frame moves on by its own `next` and `vars`. The fuzz suite freezes every state, so a write to any
 * of them would throw. So sharing them keeps hard rule 5: the copy is
 * still plain JSON, and editing it never changes `state`. The map is about half of a state and influence a third of
 * the rest, a card's steps are a third of what is left in the middle of its event, and the AI's look-ahead copies
 * states thousands of times per decision. Keys keep their order, so the copy's JSON is copyJson's exactly.
 */
export function copyState(state: GameState): GameState {
  if (state.public.map === undefined) return copyJson(state);
  const copied = copyObject(state as unknown as Plain, PUBLIC, (pub) => copyObject(pub as Plain, IN_PUBLIC, copyPart));
  return copied as unknown as GameState;
}

type Plain = Record<string, unknown>;
const PUBLIC: readonly string[] = ["public"];
const IN_PUBLIC: readonly string[] = ["map", "influence", "stack", "triggers"];
/** What a stack frame and a trigger share with their copies. */
const STEPS: readonly string[] = ["steps", "do"];
const share = (part: unknown): unknown => part;

/** One of the public parts IN_PUBLIC names: the lists of programs and reactions copied but for their steps, the rest shared. */
const copyPart = (part: unknown, key: string): unknown =>
  key === "stack" || key === "triggers" ? (part as Plain[]).map((item) => copyObject(item, STEPS, share)) : part;

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;

/** A copy of `value`, which is not an object or an array: itself, but for the numbers JSON writes otherwise. */
function copyAtom(value: unknown): unknown {
  if (typeof value === "number") return Number.isFinite(value) ? value + 0 : null;
  return value;
}

function copyValue(value: unknown): unknown {
  if (!isObject(value)) return copyAtom(value);
  return Array.isArray(value) ? copyArray(value) : copyObject(value as Plain);
}

function copyArray(value: readonly unknown[]): unknown[] {
  const out: unknown[] = new Array<unknown>(value.length);
  for (let i = 0; i < value.length; i++) {
    const item: unknown = value[i];
    // Most lists in a state are of card or country ids, so those take the short way.
    if (typeof item === "string") out[i] = item;
    else out[i] = dropped(item) ? null : copyValue(item);
  }
  return out;
}

/**
 * `value` copied key by key; the values under `special`, when named, come from `copySpecial` instead. The spread
 * copies every key in order in one step, which is much faster than key by key; only the values that JSON would write
 * otherwise, and the objects inside, are then put in their place.
 */
function copyObject(
  value: Plain,
  special?: readonly string[],
  copySpecial?: (item: unknown, key: string) => unknown,
): Plain {
  const out: Plain = { ...value };
  for (const key of Object.keys(out)) {
    const item = out[key];
    if (typeof item === "string" || typeof item === "boolean") continue;
    if (dropped(item)) delete out[key];
    else {
      const copied = copySpecial !== undefined && special?.includes(key) ? copySpecial(item, key) : copyValue(item);
      // A key named "__proto__" stays an ordinary key, as JSON.parse makes it, instead of setting the prototype.
      if (key === "__proto__") {
        Object.defineProperty(out, key, { value: copied, enumerable: true, writable: true, configurable: true });
      } else out[key] = copied;
    }
  }
  return out;
}

/** Values JSON.stringify leaves out of an object (and writes as null in an array). */
const dropped = (item: unknown): boolean =>
  item === undefined || typeof item === "function" || typeof item === "symbol";
