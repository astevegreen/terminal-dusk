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
 * (`public.map`) and the influence list (`public.influence`), which the copy shares with `state`. Nothing writes the
 * map after createGame builds it, and a change of influence always puts a new list in its place (influence.ts); the
 * fuzz suite freezes every state, so a write to either would throw. So sharing them keeps hard rule 5: the copy is
 * still plain JSON, and editing it never changes `state`. The map is about half of a state and influence a third of
 * the rest, and the AI's look-ahead copies states thousands of times per decision. Keys keep their order, so the
 * copy's JSON is copyJson's exactly.
 */
export function copyState(state: GameState): GameState {
  if (state.public.map === undefined) return copyJson(state);
  const copied = copyObject(state as unknown as Plain, PUBLIC, (pub) => copyObject(pub as Plain, SHARED, share));
  return copied as unknown as GameState;
}

type Plain = Record<string, unknown>;
const PUBLIC: readonly string[] = ["public"];
const SHARED: readonly string[] = ["map", "influence"];
const share = (part: unknown): unknown => part;

function copyValue(value: unknown): unknown {
  if (typeof value === "number") return Number.isFinite(value) ? value + 0 : null;
  if (value === null || typeof value !== "object") return value;
  return Array.isArray(value) ? copyArray(value) : copyObject(value as Plain);
}

function copyArray(value: readonly unknown[]): unknown[] {
  const out: unknown[] = new Array<unknown>(value.length);
  for (let i = 0; i < value.length; i++) {
    const item: unknown = value[i];
    out[i] = dropped(item) ? null : copyValue(item);
  }
  return out;
}

/** `value` copied key by key; the values under `special`, when named, come from `copySpecial` instead. */
function copyObject(value: Plain, special?: readonly string[], copySpecial?: (item: unknown) => unknown): Plain {
  const out: Plain = {};
  for (const key of Object.keys(value)) {
    const item = value[key];
    if (dropped(item)) continue;
    const copied = copySpecial !== undefined && special?.includes(key) ? copySpecial(item) : copyValue(item);
    // A key named "__proto__" stays an ordinary key, as JSON.parse makes it, instead of setting the prototype.
    if (key === "__proto__") {
      Object.defineProperty(out, key, { value: copied, enumerable: true, writable: true, configurable: true });
    } else out[key] = copied;
  }
  return out;
}

/** Values JSON.stringify leaves out of an object (and writes as null in an array). */
const dropped = (item: unknown): boolean =>
  item === undefined || typeof item === "function" || typeof item === "symbol";
