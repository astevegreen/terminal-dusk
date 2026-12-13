// e1-neu-002 Asian Financial Crisis: one test for each way its effect can play out.
// Each side chooses, then one draw from the deck of the side that played the card: on 3 or more contagion
// spreads (a side that stood aside gives the rival 1 at turn end); otherwise no turn-end points.
import { bothSidesAsked, describeCard, resilientBothAsked } from "../../src/test/describeCard.ts";

// On 3 or more, contagion spreads.
const SPREADS = {
  yesYes: `
        draw:lio:3
        points:lio:2
        mod:lio:-1:min1
        points:sae:2
        mod:sae:-1:min1
        points:sae:1
        points:lio:1
        points:sae:1
      `,
  yesNo: `
        draw:lio:3
        points:lio:2
        mod:lio:-1:min1
        triggerSet:turnEnd
        points:sae:2
        points:lio:1
        points:sae:2
        triggerFired:turnEnd
        points:lio:1
      `,
  noYes: `
        draw:lio:3
        triggerSet:turnEnd
        points:sae:2
        mod:sae:-1:min1
        points:sae:1
        points:lio:2
        points:sae:1
        triggerFired:turnEnd
        points:sae:1
      `,
  noNo: `
        draw:lio:3
        triggerSet:turnEnd
        triggerSet:turnEnd
        points:sae:2
        points:lio:2
        points:sae:2
        triggerFired:turnEnd
        triggerFired:turnEnd
        points:sae:1
        points:lio:1
      `,
};
// Otherwise it is contained: no turn-end points.
const CONTAINED = {
  yesYes: `
        draw:lio:2
        points:lio:2
        mod:lio:-1:min1
        points:sae:2
        mod:sae:-1:min1
        points:sae:1
        points:lio:1
        points:sae:1
      `,
  yesNo: `
        draw:lio:2
        points:lio:2
        mod:lio:-1:min1
        points:sae:2
        points:lio:1
        points:sae:2
      `,
  noYes: `
        draw:lio:2
        points:sae:2
        mod:sae:-1:min1
        points:sae:1
        points:lio:2
        points:sae:1
      `,
  noNo: `
        draw:lio:2
        points:sae:2
        points:lio:2
        points:sae:2
      `,
};

describeCard("e1-neu-002", "Asian Financial Crisis", [
  ...bothSidesAsked(SPREADS, 3),
  ...bothSidesAsked(CONTAINED, 2),
  // Resilient institutions skips the draw when a 1 is LIO's best result (#1201; docs/design/sides.md): when only
  // SAE's turn-end point hangs on it, or nothing does. When LIO's own point hangs on it, LIO's 1 is still redrawn.
  ...resilientBothAsked(CONTAINED, SPREADS, 3, ["noYes", "yesYes"]),
  {
    it: "when SAE plays it, the draw is from SAE's deck",
    playedBy: "sae",
    yes: { lio: false, sae: false },
    draw: 4,
    story: `
      points:lio:2
      draw:sae:4
      triggerSet:turnEnd
      triggerSet:turnEnd
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      triggerFired:turnEnd
      points:sae:1
      points:lio:1
    `,
  },
]);
