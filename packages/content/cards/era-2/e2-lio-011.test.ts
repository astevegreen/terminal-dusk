// e2-lio-011 Cedar Revolution 2005: LIO adds 2 in Lebanon and gets 1 point, then SAE lets Escalation drop or backs
// the old order on a draw from SAE's deck.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-011.json" with { type: "json" };

const OPENING = `
  influence:lio:lebanon:+2
  points:lio:1
`;
const REST = `
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  {
    it: "when SAE says no: Escalation drops by 1",
    yes: { sae: false },
    story: `${OPENING}
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when SAE says yes and SAE's deck gives 3: LIO adds 2 in Syria",
    yes: { sae: true },
    draw: 3,
    story: `${OPENING}
      draw:sae:3
      influence:lio:syria:+2
      ${REST}`,
  },
  {
    it: "when SAE says yes and SAE's deck gives 4: SAE adds 2 in Lebanon",
    yes: { sae: true },
    draw: 4,
    story: `${OPENING}
      draw:sae:4
      influence:sae:lebanon:+2
      ${REST}`,
  },
  {
    it: "when SAE plays it for points and says yes, the draw is still from SAE's deck",
    saePlaysForPoints: true,
    yes: { sae: true },
    draw: 4,
    story: `
      points:lio:2
      ${OPENING}
      draw:sae:4
      influence:sae:lebanon:+2
      ${REST}`,
  },
]);
