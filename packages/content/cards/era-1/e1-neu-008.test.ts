// e1-neu-008 Kyoto Protocol: one test for each way its effect can play out.
// Each side chooses, then one draw from the deck of the side that played the card: on 3 or more each side that
// committed scores 1 and takes -1 Ops; otherwise ratification stalls and it takes -1 Ops only.
import { bothSidesAsked, describeCard } from "../../src/test/describeCard.ts";

describeCard("e1-neu-008", "Kyoto Protocol", [
  // On 3 or more, the commitments hold.
  ...bothSidesAsked(
    {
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
    },
    3,
  ),
  // Otherwise ratification stalls.
  ...bothSidesAsked(
    {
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
    },
    2,
  ),
  // Resilient institutions skips the draw when a 1 is LIO's best result (#1201; docs/design/sides.md): when only
  // SAE's point hangs on it, or nothing does. When LIO's own point hangs on it, LIO's 1 is still redrawn.
  {
    it: "with Resilient institutions, LIO says no and SAE says yes: LIO's 1 stands, as a 1 is LIO's best result",
    resilient: true,
    yes: { lio: false, sae: true },
    draws: [1, 3],
    story: `
      draw:lio:1
      mod:sae:-1:min1
      points:sae:1
      points:lio:2
      points:sae:1
    `,
  },
  {
    it: "with Resilient institutions, both say no: LIO's 1 stands, as no number changes anything",
    resilient: true,
    yes: { lio: false, sae: false },
    draws: [1, 3],
    story: `
      draw:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "with Resilient institutions, LIO says yes and SAE says no: LIO's 1 is redrawn",
    resilient: true,
    yes: { lio: true, sae: false },
    draws: [1, 3],
    story: `
      draw:lio:1
      redraw:lio
      draw:lio:3
      points:lio:1
      mod:lio:-1:min1
      points:sae:2
      points:lio:1
      points:sae:2
    `,
  },
  {
    it: "with Resilient institutions, both say yes: LIO's 1 is redrawn, as a 3 also gives LIO its point",
    resilient: true,
    yes: { lio: true, sae: true },
    draws: [1, 3],
    story: `
      draw:lio:1
      redraw:lio
      draw:lio:3
      points:lio:1
      mod:lio:-1:min1
      points:sae:1
      mod:sae:-1:min1
      points:sae:1
      points:lio:1
      points:sae:1
    `,
  },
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
