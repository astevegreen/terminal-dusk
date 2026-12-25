// e2-neu-001 China Joins the WTO 2001: one test for each way its effect can play out.
// SAE 2 first. Then LIO chooses: grant permanent normal trade for LIO 3 and SAE 1 (placing only), or LIO 2.
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-neu-001", "China Joins the WTO 2001", [
  {
    it: "when LIO says yes: LIO gets 3, then SAE 1",
    yes: { lio: true },
    story: `
      points:sae:2
      points:lio:3
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when LIO says no: LIO gets 2",
    yes: { lio: false },
    story: `
      points:sae:2
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it and LIO says yes, the choice is still LIO's",
    playedBy: "sae",
    yes: { lio: true },
    story: `
      points:lio:2
      points:sae:2
      points:lio:3
      points:sae:1
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it and LIO says no",
    playedBy: "sae",
    yes: { lio: false },
    story: `
      points:lio:2
      points:sae:2
      points:lio:2
      points:lio:2
      points:sae:2
    `,
  },
]);
