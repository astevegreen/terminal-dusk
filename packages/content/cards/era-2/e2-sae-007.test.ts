// e2-sae-007 North Korean Nuclear Test 2006: SAE adds 4 influence in North Korea (5 if Korean Crisis is lasting),
// Escalation rises by 1, then one draw from SAE's deck (the World deck when LIO plays it). On 4 or more LIO loses 1 in
// Japan and SAE adds 1 in South Korea; on 3 nothing more; on 2 or less LIO adds 1 in each. Korean Crisis is set by the
// Korean Nuclear Crisis when LIO says no to a deal.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-007.json" with { type: "json" };

/** Something of LIO's next door, so that a loss there shows. */
const NEIGHBOURS = [
  { country: "japan", lio: 2, sae: 0 },
  { country: "south-korea", lio: 1, sae: 0 },
];

const CLEAN = "influence:lio:japan:-1\n influence:sae:south-korea:+1";
const FIZZLE = "influence:lio:japan:+1\n influence:lio:south-korea:+1";

/**
 * SAE plays it: what North Korea gets, the draw, and what the draw does next door. Escalation is `at` when the turn
 * starts: 2, or lower after an earlier turn whose card ended in a deal.
 */
const bySae = (north: number, draw: number, then = "", at = 2) => `
  points:lio:2
  influence:sae:north-korea:+${north}
  escalation:${at}:${at + 1}
  draw:sae:${draw}
  ${then}
  points:lio:2
  points:sae:2
  escalation:${at + 1}:${at}
`;

const crisisBefore = (deal: boolean) => [{ card: "e1-sae-014", yes: { lio: deal } }];

describeSixRegionCard(card, [
  { it: "when SAE draws 4: the blast is clean", board: NEIGHBOURS, draw: 4, story: bySae(4, 4, CLEAN) },
  { it: "when SAE draws 3: nothing more happens", board: NEIGHBOURS, draw: 3, story: bySae(4, 3) },
  { it: "when SAE draws 2: the test fizzles", board: NEIGHBOURS, draw: 2, story: bySae(4, 2, FIZZLE) },
  {
    it: "when LIO has nothing in Japan, a clean blast takes nothing there",
    draw: 4,
    story: bySae(4, 4, "influence:sae:south-korea:+1"),
  },
  {
    it: "after a Korean Nuclear Crisis with no deal, SAE adds 5",
    before: crisisBefore(false),
    board: NEIGHBOURS,
    draw: 3,
    story: bySae(5, 3),
  },
  {
    it: "after a Korean Nuclear Crisis that ended in a deal, SAE adds 4",
    before: crisisBefore(true),
    board: NEIGHBOURS,
    draw: 3,
    story: bySae(4, 3, "", 0),
  },
  {
    it: "when LIO plays it: the draw is from the World deck",
    lioPlaysForPoints: true,
    board: NEIGHBOURS,
    draw: 4,
    story: `
      influence:sae:north-korea:+4
      escalation:2:3
      draw:world:4
      ${CLEAN}
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);
