// ef-sae-001 Shadow Fleet: SAE adds 2 influence in Greece, then LIO chooses whether to enforce the price cap. Yes: SAE
// adds 3 in India and gets 1 point. No: SAE gets 2 points on one action. Nothing is drawn.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./ef-sae-001.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when LIO enforces the cap: 2 influence in Greece, 3 in India and 1 point for SAE, and no draw",
    yes: { lio: true },
    story: `
      points:lio:2
      influence:sae:greece:+2
      influence:sae:india:+3
      points:sae:1
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when LIO lets it be: 2 influence in Greece and 2 points for SAE, and no draw",
    yes: { lio: false },
    story: `
      points:lio:2
      influence:sae:greece:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);
