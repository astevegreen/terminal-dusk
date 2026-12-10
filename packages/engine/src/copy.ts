// State is plain JSON, so a copy that walks it shares nothing with the original. It gives exactly what a JSON round
// trip gives (JSON.parse(JSON.stringify(value))), about three times faster: `apply` copies the whole state on every
// answer, and the AI's look-ahead applies thousands of answers per decision (#1035).
// - an object keeps its keys in the same order, and drops a key whose value is undefined, a function or a symbol;
// - in an array those become null, as do NaN and the infinities anywhere, and -0 becomes 0.
export const copyJson = <T>(value: T): T => copyValue(value) as T;

function copyValue(value: unknown): unknown {
  if (typeof value === "number") return Number.isFinite(value) ? value + 0 : null;
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    const out: unknown[] = new Array<unknown>(value.length);
    for (let i = 0; i < value.length; i++) {
      const item: unknown = value[i];
      out[i] = dropped(item) ? null : copyValue(item);
    }
    return out;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    const item = (value as Record<string, unknown>)[key];
    if (!dropped(item)) out[key] = copyValue(item);
  }
  return out;
}

/** Values JSON.stringify leaves out of an object (and writes as null in an array). */
const dropped = (item: unknown): boolean =>
  item === undefined || typeof item === "function" || typeof item === "symbol";
