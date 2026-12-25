// e1-sae-007 Taiwan Strait Crisis 1996: Escalation rises first, then LIO sends the carriers (SAE gets 2 points) or
// gives ground in Taiwan (LIO loses 1 there and SAE adds 3).
import { describeLioChoiceCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-007.json" with { type: "json" };

describeLioChoiceCard(
  card,
  [3, "Taiwan Strait Crisis 1996", "taiwan"],
  [
    [
      "when LIO says yes: SAE gets 2 points to use on one action",
      `
      points:lio:2
      escalation:2:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
    ],
    [
      "when LIO says no: LIO loses 1 in Taiwan and SAE adds 3 there",
      `
      points:lio:2
      escalation:2:3
      influence:lio:taiwan:-1
      influence:sae:taiwan:+3
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
    ],
    [
      "when LIO says no with nothing in Taiwan, it loses nothing and SAE still adds 3",
      `
      points:lio:2
      escalation:2:3
      influence:sae:taiwan:+3
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
    ],
  ],
);
