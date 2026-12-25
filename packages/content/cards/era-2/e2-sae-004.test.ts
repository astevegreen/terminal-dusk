// e2-sae-004 Estonian Cyberattacks 2007: SAE gets 1 point, then draws from its own deck (the World deck when LIO plays
// it). On 3 or more SAE adds 1 influence in Estonia; on 2 or less LIO adds 2 there.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-004.json" with { type: "json" };

/** SAE plays it: its point, the draw, then whose influence Estonia gets. */
const bySae = (draw: number, lands: string) => `
  points:lio:2
  points:sae:1
  draw:sae:${draw}
  ${lands}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** LIO plays it for points, the event first: the same event, drawn from the World deck, then LIO's 1 point. */
const byLio = (draw: number, lands: string) => `
  points:sae:1
  draw:world:${draw}
  ${lands}
  points:lio:1
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when SAE draws 3: SAE adds 1 in Estonia", draw: 3, story: bySae(3, "influence:sae:estonia:+1") },
  { it: "when SAE draws 2: LIO adds 2 in Estonia", draw: 2, story: bySae(2, "influence:lio:estonia:+2") },
  {
    it: "when LIO plays it and the World deck shows 3: SAE adds 1 in Estonia",
    lioPlaysForPoints: true,
    draw: 3,
    story: byLio(3, "influence:sae:estonia:+1"),
  },
  {
    it: "when LIO plays it and the World deck shows 2: LIO adds 2 in Estonia",
    lioPlaysForPoints: true,
    draw: 2,
    story: byLio(2, "influence:lio:estonia:+2"),
  },
]);
