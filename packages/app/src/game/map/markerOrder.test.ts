import { describe, expect, it } from "vitest";
import type { Choice } from "../../promptChoices.tsx";
import { inTabOrder } from "./markerOrder.ts";
import type { MapPicks } from "./mapPicks.ts";

const country = (id: string): { id: string } => ({ id });
const all = ["a", "b", "c", "d", "e"].map(country);
const ids = (list: readonly { id: string }[]): string[] => list.map((c) => c.id);

/** Picks whose choices carry `why` for the listed countries and none for the others. */
function picks(entries: Record<string, string | undefined>): MapPicks {
  const choices = new Map(
    Object.entries(entries).map(([id, why]) => [
      id,
      { text: id, why, disabled: why !== undefined } as unknown as Choice,
    ]),
  );
  return { choices, answer: () => undefined };
}

describe("the countries in the order Tab visits them", () => {
  it("puts the dimmed countries that have a reason after all the others, each group in the map's order", () => {
    const order = inTabOrder(all, picks({ a: "Closed", b: undefined, d: "Not enough points" }));
    expect(ids(order)).toEqual(["b", "c", "e", "a", "d"]);
  });

  it("keeps the map's own order while no decision waits for a country", () => {
    expect(inTabOrder(all, undefined)).toBe(all);
    expect(ids(inTabOrder(all, picks({})))).toEqual(ids(all));
  });

  it("keeps the map's own order when no country has a reason", () => {
    expect(ids(inTabOrder(all, picks({ b: undefined, c: undefined })))).toEqual(ids(all));
  });
});
