// e3-lio-017 Libya 2011: SAE loses 1 influence in Libya, LIO adds 2 there and gets 1 point to use, then LIO chooses
// whether to stay and rebuild. Yes: the score moves 1 towards SAE. No: SAE adds 3 influence in Libya.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-017.json" with { type: "json" };

/** The rest of the turn after LIO's play. */
const REST = `
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;
const WAR = `
  influence:lio:libya:+2
  points:lio:1
`;
const board = [{ country: "libya", lio: 0, sae: 2 }];

describeSixRegionCard(card, [
  {
    it: "when LIO stays to rebuild: the score moves 1 towards SAE",
    board,
    yes: { lio: true },
    story: `
      influence:sae:libya:-1
      ${WAR}
      score:0:1
      ${REST}`,
  },
  {
    it: "when LIO leaves: SAE adds 3 influence in Libya",
    board,
    yes: { lio: false },
    story: `
      influence:sae:libya:-1
      ${WAR}
      influence:sae:libya:+3
      ${REST}`,
  },
  {
    it: "with no SAE influence in Libya, none is lost and the card goes on",
    yes: { lio: false },
    story: `
      ${WAR}
      influence:sae:libya:+3
      ${REST}`,
  },
  {
    it: "when SAE plays it for points and LIO stays: LIO still chooses, gets its point, and the score moves 1 towards SAE",
    board,
    saePlaysForPoints: true,
    yes: { lio: true },
    story: `
      points:lio:2
      influence:sae:libya:-1
      ${WAR}
      score:0:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1`,
  },
  {
    it: "when SAE plays it for points and LIO leaves: SAE adds 3 influence in Libya before its own points",
    board,
    saePlaysForPoints: true,
    yes: { lio: false },
    story: `
      points:lio:2
      influence:sae:libya:-1
      ${WAR}
      influence:sae:libya:+3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1`,
  },
]);
