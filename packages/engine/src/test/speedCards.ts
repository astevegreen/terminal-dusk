// The speed test's cards (speedFloor.test.ts): the test ruleset with the card overhaul's new steps (#1106) on cards both
// sides hold in every game, so a slow step shows in its floor.
import type { Ruleset } from "../types.ts";
import { sideCard, withCards } from "./game.ts";
import { spend } from "./mapGame.ts";

export const speedRuleset: Ruleset = withCards(
  sideCard("l2", 2, [
    { op: "addInfluence", side: "lio", country: "charlie", amount: 1 },
    spend("lio", 2, { in: { regions: ["north"] } }),
  ]),
  sideCard("s2", 2, [
    { op: "removeInfluence", side: "lio", country: "charlie", amount: 1 },
    spend("sae", 2, { in: { countries: ["charlie", "delta", "echo"] } }),
  ]),
  sideCard("l3", 2, [
    { op: "moveScore", towards: "lio", by: 1 },
    spend("lio", 3, { placeOnly: true, oncePerCountry: true }),
  ]),
  sideCard("s3", 2, [
    { op: "moveScore", towards: "sae", by: 1 },
    spend("sae", 2, { in: { regions: ["north", "south"] }, placeOnly: true, flatCost: true }),
  ]),
);
