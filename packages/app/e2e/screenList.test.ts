// The list of screens the browser test walks (screenList.ts) holds every value of the app's `Screen` type (#784): a
// value added to the type without a row fails here, whether or not the compiler is run.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { srcPath } from "./cssReader.ts";
import { ALL_ROWS, OTHER_ROWS, SCREEN_ROWS } from "./screenList.ts";

const declared = (): string[] => {
  const source = readFileSync(srcPath("home/HomeScreen.tsx"), "utf8");
  const union = /export type Screen =([^;]+);/.exec(source)?.[1] ?? "";
  return [...union.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1]!);
};

describe("the screens the browser test walks", () => {
  it("hold a row for every value of the Screen type, and no other", () => {
    const values = declared();
    expect(values.length).toBeGreaterThan(5);
    expect(Object.keys(SCREEN_ROWS).sort((a, b) => a.localeCompare(b))).toEqual(
      [...values].sort((a, b) => a.localeCompare(b)),
    );
  });

  it("add home, the Play online steps, watching and the empty replay, which the type does not hold", () => {
    expect(OTHER_ROWS.map((row) => row.name)).toEqual(
      expect.arrayContaining(["home", "watching, before its game loads", "the empty replay's alert"]),
    );
    expect(OTHER_ROWS.filter((row) => row.name.startsWith("Play online")).length).toBeGreaterThanOrEqual(3);
    expect(new Set(ALL_ROWS.map((row) => row.name)).size).toBe(ALL_ROWS.length);
  });
});
