// e1-sae-014 Korean Nuclear Crisis 1994: SAE gains in North Korea, then LIO makes a deal (1 more there, and a calmer
// world) or refuses (LIO loses 1 in Japan, SAE gains in South Korea, Escalation rises and the crisis is lasting).
import { describeLioChoiceCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-014.json" with { type: "json" };

describeLioChoiceCard(
  card,
  [2, "Korean Nuclear Crisis 1994", "japan"],
  [
    [
      "when LIO says yes: SAE adds 1 more in North Korea and Escalation drops by 1",
      `
      points:lio:2
      influence:sae:north-korea:+1
      influence:sae:north-korea:+1
      escalation:2:1
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
    ],
    [
      "when LIO says no: LIO loses 1 in Japan, SAE adds 1 in South Korea and the crisis is lasting",
      `
      points:lio:2
      influence:sae:north-korea:+1
      influence:lio:japan:-1
      influence:sae:south-korea:+1
      escalation:2:3
      lasting:Korean Crisis
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
    ],
    [
      "when LIO says no with nothing in Japan, it loses nothing and the card goes on",
      `
      points:lio:2
      influence:sae:north-korea:+1
      influence:sae:south-korea:+1
      escalation:2:3
      lasting:Korean Crisis
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
    ],
  ],
);
