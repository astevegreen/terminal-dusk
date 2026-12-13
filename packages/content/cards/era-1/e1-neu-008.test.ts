// e1-neu-008 Kyoto Protocol: one test for each way its effect can play out.
// Each side chooses, then one draw from the deck of the side that played the card: on 3 or more each side that
// committed scores 1 and takes -1 Ops; otherwise ratification stalls and it takes -1 Ops only.
import { bothSidesAsked, describeCard, resilientBothAsked } from "../../src/test/describeCard.ts";

// On 3 or more, the commitments hold.
const HOLD = {
  yesYes: `
        draw:lio:3
        points:lio:1
        mod:lio:-1:min1
        points:sae:1
        mod:sae:-1:min1
        points:sae:1
        points:lio:1
        points:sae:1
      `,
  yesNo: `
        draw:lio:3
        points:lio:1
        mod:lio:-1:min1
        points:sae:2
        points:lio:1
        points:sae:2
      `,
  noYes: `
        draw:lio:3
        points:sae:1
        mod:sae:-1:min1
        points:sae:1
        points:lio:2
        points:sae:1
      `,
  noNo: `
        draw:lio:3
        points:sae:2
        points:lio:2
        points:sae:2
      `,
};
// Otherwise ratification stalls.
const STALL = {
  yesYes: `
        draw:lio:2
        mod:lio:-1:min1
        mod:sae:-1:min1
        points:sae:1
        points:lio:1
        points:sae:1
      `,
  yesNo: `
        draw:lio:2
        mod:lio:-1:min1
        points:sae:2
        points:lio:1
        points:sae:2
      `,
  noYes: `
        draw:lio:2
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

describeCard("e1-neu-008", "Kyoto Protocol", [
  ...bothSidesAsked(HOLD, 3),
  ...bothSidesAsked(STALL, 2),
  // Resilient institutions skips the draw when a 1 is LIO's best result (#1201; docs/design/sides.md): when only
  // SAE's point hangs on it, or nothing does. When LIO's own point hangs on it, LIO's 1 is still redrawn.
  ...resilientBothAsked(STALL, HOLD, 3, ["noYes", "noNo"]),
  {
    it: "when SAE plays it, the draw is from SAE's deck",
    playedBy: "sae",
    yes: { lio: true, sae: true },
    draw: 3,
    story: `
      points:lio:2
      draw:sae:3
      points:lio:1
      mod:lio:-1:min1
      points:sae:1
      mod:sae:-1:min1
      points:lio:1
      points:sae:1
    `,
  },
]);
