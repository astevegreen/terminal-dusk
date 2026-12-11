// Whether two values are the same answer: the same JSON once object keys are sorted. apply checks a given answer
// against every legal one, and the AI's look-ahead applies thousands of answers per decision (#1055), so plain JSON
// values are compared directly; anything JSON would change or drop is compared as canonical text, as before.

/** JSON with object keys sorted, so equal values match whatever order their keys arrived in. */
export const canonical = (value: unknown): string | undefined =>
  JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) // keys are never equal
      : v,
  );

/** True when canonical(a) === canonical(b). */
export function sameJson(a: unknown, b: unknown): boolean {
  return plainEqual(a, b) ?? canonical(a) === canonical(b);
}

type Plain = "atom" | "array" | "object";

/**
 * What kind of plain JSON `v` is at its top: a string, boolean, finite number or null ("atom"), an array, or an object
 * with no toJSON whose prototype is Object's or none. Undefined for anything JSON would change or drop.
 */
function plainKind(v: unknown): Plain | undefined {
  if (v === null || typeof v === "string" || typeof v === "boolean") return "atom";
  if (typeof v === "number") return Number.isFinite(v) ? "atom" : undefined;
  if (typeof v !== "object") return undefined;
  if (Array.isArray(v)) return "array";
  const proto: unknown = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return undefined;
  return "toJSON" in v ? undefined : "object";
}

/** Whether a and b have the same canonical JSON, or undefined when only canonical text can tell. */
function plainEqual(a: unknown, b: unknown): boolean | undefined {
  const kind = plainKind(a);
  const other = plainKind(b);
  if (kind === undefined || other === undefined) return undefined;
  if (kind !== other) return false;
  if (kind === "atom") return a === b; // 0 and -0 are both "0"
  if (kind === "array") return arraysEqual(a as unknown[], b as unknown[]);
  return objectsEqual(a as Record<string, unknown>, b as Record<string, unknown>);
}

function arraysEqual(a: unknown[], b: unknown[]): boolean | undefined {
  if (a.length !== b.length) return false;
  let unsure = false;
  for (let i = 0; i < a.length; i++) {
    const same = plainEqual(a[i], b[i]);
    if (same === false) return false;
    if (same === undefined) unsure = true;
  }
  return unsure ? undefined : true;
}

function objectsEqual(a: Record<string, unknown>, b: Record<string, unknown>): boolean | undefined {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return differentKeys(a, b);
  let unsure = false;
  for (const key of keys) {
    // JSON and Object.keys see only enumerable own keys.
    if (!Object.prototype.propertyIsEnumerable.call(b, key)) return differentKeys(a, b);
    const same = plainEqual(a[key], b[key]);
    if (same === false) return false;
    if (same === undefined) unsure = true;
  }
  return unsure ? undefined : true;
}

/**
 * Objects whose keys differ: different JSON, unless a key's value is one JSON drops (undefined, a function), which
 * could leave the same keys once dropped. Then canonical text decides.
 */
function differentKeys(a: Record<string, unknown>, b: Record<string, unknown>): false | undefined {
  const odd = (o: Record<string, unknown>): boolean => Object.values(o).some((v) => plainKind(v) === undefined);
  return odd(a) || odd(b) ? undefined : false;
}
