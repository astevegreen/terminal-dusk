// Property test for copyJson (#1035): it gives exactly what a JSON round trip gives, for any value JSON can carry and
// for the values JSON quietly changes (undefined, functions, NaN, infinities, -0, holes in arrays), and the copy
// shares nothing with the original.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { copyJson } from "./copy.ts";

const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;

/** Leaves JSON writes as they are, and leaves JSON changes or drops. */
const leaf = fc.oneof(
  fc.integer(),
  fc.double(),
  fc.constantFrom(-0, Number.NaN, Infinity, -Infinity, null, true, false, undefined, () => 1, Symbol("s")),
  fc.string(),
);

/** Nested objects and arrays, with keys that look like numbers (their order differs from insertion order). */
const { tree } = fc.letrec((tie) => ({
  tree: fc.oneof({ depthSize: "small" }, leaf, tie("array"), tie("object")),
  array: fc.oneof(fc.array(tie("tree")), fc.sparseArray(tie("tree"))),
  object: fc.dictionary(fc.oneof(fc.string(), fc.nat({ max: 20 }).map(String)), tie("tree")),
}));

describe("copyJson", () => {
  it("equals a JSON round trip, key order included", () => {
    fc.assert(
      fc.property(fc.oneof(fc.array(tree), fc.dictionary(fc.string(), tree)), (value) => {
        expect(JSON.stringify(copyJson(value))).toBe(JSON.stringify(roundTrip(value)));
        expect(copyJson(value)).toStrictEqual(roundTrip(value));
      }),
      { numRuns: 500 },
    );
  });

  it("shares no object or array with the original", () => {
    const original = { a: [1, { b: [2, 3] }], c: { d: { e: 4 } } };
    const copy = copyJson(original);
    copy.a.push(5);
    (copy.a[1] as { b: number[] }).b.push(6);
    copy.c.d.e = 7;
    expect(original).toEqual({ a: [1, { b: [2, 3] }], c: { d: { e: 4 } } });
  });

  it("keeps a key named __proto__ as an ordinary key, as JSON.parse does", () => {
    const value = JSON.parse('{"__proto__":{"a":1},"b":2}') as unknown;
    expect(JSON.stringify(copyJson(value))).toBe('{"__proto__":{"a":1},"b":2}');
  });

  it("turns -0 into 0 and NaN into null, as JSON does", () => {
    expect(Object.is(copyJson({ n: -0 }).n, 0)).toBe(true);
    expect(copyJson([Number.NaN, undefined])).toEqual([null, null]);
  });
});
