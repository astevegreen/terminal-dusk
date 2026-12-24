// #1106, plan step 3b: the card schema's limits on a spendPoints step. A card may only name regions and countries of
// the six-region map, and a slip is refused with the name it got wrong.
import { describe, expect, it } from "vitest";
import { issuesOf, lioCard, yesNo } from "./test/cards.ts";

const spend = (fields: object) => ({ op: "spendPoints", side: "lio", amount: 2, ...fields });
/** The issues of a card with `step` at the top of its effect, and in an if's then, each as "path: message". */
const issuesWith = (step: unknown): string[][] =>
  [[step], [yesNo, { op: "if", cond: { op: "yes", var: "agreed" }, then: [step] }]].map((effect) =>
    issuesOf({ ...lioCard(), effect }).map((issue) => `${String(issue.path.at(-1))}: ${issue.message}`),
  );

describe("card schema: a limited spendPoints step", () => {
  it.each<[string, object]>([
    ["one region", { in: { regions: ["europe"] } }],
    ["several regions", { in: { regions: ["europe", "americas", "sub-saharan-africa"] } }],
    ["several countries", { in: { countries: ["poland", "ukraine"] } }],
    ["placing only", { placeOnly: true }],
    ["every option", { in: { countries: ["poland"] }, placeOnly: true, oncePerCountry: true, flatCost: true }],
  ])("accepts %s", (_, fields) => {
    expect(issuesWith(spend(fields))).toEqual([[], []]);
  });

  it.each<[string, object, string]>([
    ["an unknown region", { in: { regions: ["europe", "atlantis"] } }, '1: The map has no region "atlantis".'],
    ["an unknown country", { in: { countries: ["polnad"] } }, '0: The map has no country "polnad".'],
    ["a country named as a region", { in: { regions: ["poland"] } }, '0: The map has no region "poland".'],
    ["an empty list", { in: { countries: [] } }, "countries: A limit names at least one country."],
    ["a name twice", { in: { regions: ["europe", "europe"] } }, "regions: A limit names each region once."],
  ])("refuses %s and says why", (_, fields, message) => {
    for (const issues of issuesWith(spend(fields))) expect(issues).toEqual([message]);
  });

  it.each<[string, object]>([
    ["both lists at once", { in: { regions: ["europe"], countries: ["poland"] } }],
    ["no list", { in: {} }],
    ["another kind of list", { in: { eras: ["era-1"] } }],
    ["a flag that is false", { placeOnly: false }],
    ["the engine's own play", { play: true }],
  ])("refuses %s", (_, fields) => {
    for (const issues of issuesWith(spend(fields))) expect(issues).not.toEqual([]);
  });

  it.each(["oncePerCountry", "flatCost"])("refuses %s without placeOnly", (key) => {
    for (const issues of issuesWith(spend({ [key]: true }))) {
      expect(issues).toEqual([
        `${key}: Only points that just place influence (placeOnly) can be once per country or at a flat cost.`,
      ]);
    }
  });
});
