// #1106, plan steps 3c and 3d: the card schema's fixed changes of influence and moves of the score. A card may only name
// countries of the six-region map, and a slip is refused with the name it got wrong.
import { describe, expect, it } from "vitest";
import { issuesOf, lioCard, yesNo } from "./test/cards.ts";

/** The issues of a card with `step` at the top of its effect, and in an if's then, each as "path: message". */
const issuesWith = (step: unknown): string[][] =>
  [[step], [yesNo, { op: "if", cond: { op: "yes", var: "agreed" }, then: [step] }]].map((effect) =>
    issuesOf({ ...lioCard(), effect }).map((issue) => `${String(issue.path.at(-1))}: ${issue.message}`),
  );

describe.each(["addInfluence", "removeInfluence"])("card schema: an %s step", (op) => {
  const step = (fields: object = {}) => ({ op, side: "sae", country: "poland", amount: 1, ...fields });

  it("accepts a side, a country of the map and a whole amount", () => {
    expect(issuesWith(step())).toEqual([[], []]);
    expect(issuesWith(step({ side: "lio", country: "ukraine", amount: 3 }))).toEqual([[], []]);
  });

  it("refuses an unknown country, naming it, and a region in a country's place", () => {
    for (const issues of issuesWith(step({ country: "polnad" }))) {
      expect(issues).toEqual(['country: The map has no country "polnad".']);
    }
    for (const issues of issuesWith(step({ country: "europe" }))) {
      expect(issues).toEqual(['country: The map has no country "europe".']);
    }
  });

  it.each<[string, object]>([
    ["an amount of 0", { amount: 0 }],
    ["a negative amount", { amount: -1 }],
    ["part of an influence", { amount: 0.5 }],
    ["both sides", { side: "both" }],
    ["the side that played it", { side: "player" }],
    ["a key it doesn't have", { points: 1 }],
  ])("refuses %s", (_, fields) => {
    for (const issues of issuesWith(step(fields))) expect(issues).not.toEqual([]);
  });
});

describe("card schema: a moveScore step", () => {
  const step = (fields: object = {}) => ({ op: "moveScore", towards: "lio", by: 1, ...fields });

  it("accepts 1 or 2 steps towards a side", () => {
    expect(issuesWith(step())).toEqual([[], []]);
    expect(issuesWith(step({ towards: "sae", by: 2 }))).toEqual([[], []]);
  });

  it.each([0, 3, -1, 1.5, "1"])("refuses %s steps, saying what it takes", (by) => {
    for (const issues of issuesWith(step({ by }))) {
      expect(issues).toEqual(["by: A card moves the score track 1 or 2 steps."]);
    }
  });

  it.each<[string, object]>([
    ["both sides", { towards: "both" }],
    ["the side that played it", { towards: "player" }],
    ["a key it doesn't have", { side: "lio" }],
  ])("refuses %s", (_, fields) => {
    for (const issues of issuesWith(step(fields))) expect(issues).not.toEqual([]);
  });
});
