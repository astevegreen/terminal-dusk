import { describe, expect, it } from "vitest";
import { eventSpendNow } from "./eventSpend.ts";

describe("eventSpendNow", () => {
  it("adds and takes off what the modifiers in force say, for the side they are about, never below their floor", () => {
    const more = { mod: { hook: "opsValue" as const, side: "sae" as const, add: 1 } };
    const less = { mod: { hook: "opsValue" as const, side: "both" as const, add: -1, min: 1 } };
    expect(eventSpendNow(1, [more], "sae")).toBe(2);
    expect(eventSpendNow(1, [more], "lio")).toBe(1);
    expect(eventSpendNow(2, [less], "lio")).toBe(1);
    expect(eventSpendNow(1, [less], "lio")).toBe(1);
    expect(eventSpendNow(2, [], "lio")).toBe(2);
  });
});
