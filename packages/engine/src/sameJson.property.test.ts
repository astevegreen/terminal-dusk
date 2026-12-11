// Property test for sameJson (#1055): apply's check of an answer against the legal ones gives exactly what comparing
// canonical JSON text gave before, for plain JSON and for the values JSON changes or drops (undefined, functions, NaN,
// infinities, -0, holes in arrays, a toJSON), whatever order object keys arrive in.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canonical, sameJson } from "./sameJson.ts";

/** Few distinct leaves, so two random values are often equal. */
const leaf = fc.oneof(
  fc.integer({ min: -2, max: 2 }),
  fc.constantFrom(-0, 0.5, Number.NaN, Infinity, null, true, false, undefined, () => 1, Symbol("s"), "a", "b", "1"),
  fc.constantFrom({ toJSON: () => 1 }, { toJSON: 1 }, new Date(0), Object.create(null) as object),
);

/** Nested objects and arrays over a few keys, some that look like numbers and one named __proto__. */
const { tree } = fc.letrec((tie) => ({
  tree: fc.oneof({ depthSize: "small" }, leaf, tie("array"), tie("object")),
  array: fc.oneof(fc.array(tie("tree"), { maxLength: 3 }), fc.sparseArray(tie("tree"), { maxLength: 3 })),
  object: fc
    .array(fc.tuple(fc.constantFrom("kind", "card", "1", "0", "__proto__", "x"), tie("tree")), { maxLength: 4 })
    .map((entries) => Object.fromEntries(entries)),
}));

/** A deep copy of `value` with every plain object's keys in reverse order; anything else is kept as it is. */
function reordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reordered);
  if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([k, v]) => [k, reordered(v)]),
  );
}

describe("sameJson", () => {
  it("agrees with comparing canonical JSON text for any two values", () => {
    fc.assert(
      fc.property(tree, tree, (a, b) => {
        expect(sameJson(a, b)).toBe(canonical(a) === canonical(b));
      }),
      { numRuns: 2000 },
    );
  });

  it("agrees with canonical text for a value and the same value with its keys reordered", () => {
    fc.assert(
      fc.property(tree, (a) => {
        const b = reordered(a);
        expect(sameJson(a, b)).toBe(canonical(a) === canonical(b));
        expect(sameJson(b, a)).toBe(canonical(a) === canonical(b));
      }),
      { numRuns: 1000 },
    );
  });

  it("matches answers whatever order their keys arrived in", () => {
    expect(
      sameJson({ kind: "playCardAs", card: "c1", as: "event" }, { as: "event", card: "c1", kind: "playCardAs" }),
    ).toBe(true);
    expect(sameJson({ kind: "placeInfluence", country: "a" }, { kind: "placeInfluence", country: "b" })).toBe(false);
  });

  it("treats a key JSON drops as absent, as canonical text does", () => {
    expect(sameJson({ kind: "pass", extra: undefined }, { kind: "pass" })).toBe(true);
    expect(sameJson([undefined], [null])).toBe(true);
    expect(sameJson({ n: -0 }, { n: 0 })).toBe(true);
    expect(sameJson({ n: Number.NaN }, { n: null })).toBe(true);
  });

  it("ignores a key JSON cannot see (not enumerable), as canonical text does", () => {
    const hidden = Object.defineProperty({ j: 1 }, "k", { value: 1, enumerable: false });
    expect(sameJson({ k: 1 }, hidden)).toBe(false);
    expect(sameJson({ j: 1 }, hidden)).toBe(true);
  });
});
