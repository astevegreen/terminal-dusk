// e2-sae-012 Abu Ghraib 2004: the score moves 1 towards SAE and SAE adds 1 influence in Iraq; if coalition fractures is
// lasting (Invasion of Iraq records it), LIO also loses 1 influence in Iraq.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-012.json" with { type: "json" };

/** SAE plays it: the score and Iraq, then the rest of the turn. */
const photographs = (more: string, move = "0:1") => `
  points:lio:2
  score:${move}
  influence:sae:iraq:+1
  ${more}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "without coalition fractures, LIO keeps its influence in Iraq",
    board: [{ country: "iraq", lio: 2, sae: 0 }],
    story: photographs(""),
  },
  {
    it: "after Invasion of Iraq, LIO also loses 1 influence in Iraq",
    before: [{ card: "e2-sae-001", yes: { lio: false } }],
    // The Invasion's turn ends with a Credibility gap, so this turn starts 1 step towards LIO.
    story: photographs("influence:lio:iraq:-1", "-1:0"),
  },
]);
