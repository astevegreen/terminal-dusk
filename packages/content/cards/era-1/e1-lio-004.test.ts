// e1-lio-004 NATO Enlargement 1999: LIO moves into Poland with 2 points to follow up, then SAE protests (2 in Belarus)
// or takes the partnership (1 point).
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-lio-004.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE says yes: SAE gains 2 in Belarus",
    yes: { sae: true },
    story: `
      influence:lio:poland:+2
      points:lio:2
      influence:sae:belarus:+2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "when SAE says no: SAE gets 1 point",
    yes: { sae: false },
    story: `
      influence:lio:poland:+2
      points:lio:2
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);
