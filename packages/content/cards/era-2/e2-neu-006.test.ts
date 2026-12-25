// e2-neu-006 Natanz Revealed 2002: records programme revealed, then each side, in secret, presses on or holds back.
// Both: the score moves 1 towards LIO. Only LIO: SAE gets 1 point. Only SAE: it adds 2 influence in Iran. Neither:
// LIO adds 1 influence there. The influence shows on the six-region map, where Iran is.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-neu-006.json" with { type: "json" };

/** LIO plays it: the tag, what the answers bring, then the rest of the turn. */
const natanz = (outcome: string) => `
  lasting:programme revealed
  ${outcome}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when both press on: the score moves 1 towards LIO",
    yes: { lio: true, sae: true },
    story: natanz("score:0:-1"),
  },
  {
    it: "when only LIO presses on: SAE gets 1 point",
    yes: { lio: true, sae: false },
    story: natanz("points:sae:1"),
  },
  {
    it: "when only SAE presses on: it adds 2 influence in Iran",
    yes: { lio: false, sae: true },
    story: natanz("influence:sae:iran:+2"),
  },
  {
    it: "when both hold back: LIO adds 1 influence in Iran",
    yes: { lio: false, sae: false },
    story: natanz("influence:lio:iran:+1"),
  },
  {
    it: "when SAE plays it, the answers count the same",
    playedBy: "sae",
    yes: { lio: false, sae: true },
    story: `
      points:lio:2
      lasting:programme revealed
      influence:sae:iran:+2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);
