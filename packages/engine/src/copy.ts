// State is plain JSON, so a copy that walks it shares nothing with the original. It gives exactly what a JSON round
// trip gives (JSON.parse(JSON.stringify(value))), about three times faster: `apply` copies the whole state on every
// answer, and the AI's look-ahead applies thousands of answers per decision (#1035).
// - an object keeps its keys in the same order, and drops a key whose value is undefined, a function or a symbol;
// - in an array those become null, as do NaN and the infinities anywhere, and -0 becomes 0.
// Values JSON refuses (a bigint, a cycle) or a bare undefined at the top are not engine data (integers only, hard
// rule 5); here they are returned or overflow instead of throwing JSON's own error.
export const copyJson = <T>(value: T): T => copyValue(value) as T;

function copyValue(value: unknown): unknown {
  if (typeof value === "number") return Number.isFinite(value) ? value + 0 : null;
  if (value === null || typeof value !== "object") return value;
  return Array.isArray(value) ? copyArray(value) : copyObject(value as Record<string, unknown>);
}

function copyArray(value: readonly unknown[]): unknown[] {
  const out: unknown[] = new Array<unknown>(value.length);
  for (let i = 0; i < value.length; i++) {
    const item: unknown = value[i];
    out[i] = dropped(item) ? null : copyValue(item);
  }
  return out;
}

function copyObject(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    const item = value[key];
    if (dropped(item)) continue;
    // A key named "__proto__" stays an ordinary key, as JSON.parse makes it, instead of setting the prototype.
    if (key === "__proto__") {
      Object.defineProperty(out, key, { value: copyValue(item), enumerable: true, writable: true, configurable: true });
    } else out[key] = copyValue(item);
  }
  return out;
}

/** Values JSON.stringify leaves out of an object (and writes as null in an array). */
const dropped = (item: unknown): boolean =>
  item === undefined || typeof item === "function" || typeof item === "symbol";
