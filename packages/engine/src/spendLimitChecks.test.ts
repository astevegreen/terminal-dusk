// createGame refuses a card whose limited spendPoints step is malformed (#1106, plan step 3b; spendLimit.ts), at any
// depth, and takes each well-formed one, a name its map lacks included.
import { describe, expect, it } from "vitest";
import { createGame } from "./index.ts";
import type { Step } from "./index.ts";
import { choose, ifYes, sideCard, withCards } from "./test/game.ts";
import { mapSetup } from "./test/map.ts";
import { spend } from "./test/mapGame.ts";

/** What createGame says of a game whose l2 has `steps` as its event: "accepted", or its message. */
function verdict(steps: Step[]): string {
  const r = createGame(withCards(sideCard("l2", 1, steps)), mapSetup(), "seed-1");
  return r.ok ? "accepted" : (r.error.message ?? "no message");
}
/** A spend with `limits` that the types would refuse. */
const odd = (limits: object): Step => ({ ...spend("lio", 1), ...limits }) as Step;

const BAD_LIST = "limits its points to something other than one list of regions or of countries";

describe("a limited spend's card checks", () => {
  it.each<[string, Step]>([
    ["regions", spend("lio", 1, { in: { regions: ["north", "south"] } })],
    ["countries", spend("lio", 1, { in: { countries: ["alpha"] } })],
    ["a country the map lacks", spend("lio", 1, { in: { countries: ["nowhere"] } })],
    [
      "every option",
      spend("sae", 1, { in: { regions: ["east"] }, placeOnly: true, oncePerCountry: true, flatCost: true }),
    ],
  ])("takes %s", (_, step) => {
    expect(verdict([step])).toBe("accepted");
  });

  it.each<[string, object, string]>([
    ["no list", { in: {} }, BAD_LIST],
    ["both lists", { in: { regions: ["north"], countries: ["alpha"] } }, BAD_LIST],
    ["another key", { in: { eras: ["north"] } }, BAD_LIST],
    ["an empty list", { in: { regions: [] } }, BAD_LIST],
    ["a list that is not one", { in: { countries: "alpha" } }, BAD_LIST],
    ["a limit that is not an object", { in: null }, BAD_LIST],
    ["a name that is not text", { in: { countries: [3] } }, BAD_LIST],
    ["an empty name", { in: { countries: [""] } }, BAD_LIST],
    ["a name twice", { in: { countries: ["alpha", "alpha"] } }, BAD_LIST],
    ["a flag that is false", { placeOnly: false }, "placeOnly is not true"],
    ["another flag that is not true", { placeOnly: true, flatCost: 1 }, "flatCost is not true"],
    ["once per country without placing only", { oncePerCountry: true }, "without placeOnly"],
    ["a flat cost without placing only", { flatCost: true }, "without placeOnly"],
    ["the engine's own play", { play: true }, "only the engine may"],
    ["the engine's own card points", { cardPoints: true }, "only the engine may"],
  ])("refuses %s", (_, limits, reason) => {
    expect(verdict([odd(limits)])).toContain(reason);
  });

  it("refuses one inside an if", () => {
    expect(verdict([choose("a"), ifYes("a", [odd({ in: {} })])])).toContain(BAD_LIST);
  });
});
