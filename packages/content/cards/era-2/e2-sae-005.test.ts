// e2-sae-005 Litvinenko Poisoning 2006: SAE gets 2 points (3 with Second Chechen War), then LIO expels diplomats (SAE's
// spends are worth 1 less for the turn) or does not (LIO gets 1 point for placing influence).
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-sae-005", "Litvinenko Poisoning 2006", [
  {
    it: "when LIO expels: SAE gets 2, and each later SAE spend is worth 1 less",
    yes: { lio: true },
    story: `
      points:lio:2
      points:sae:2
      mod:sae:-1:min1
      points:lio:2
      points:sae:1
    `,
  },
  {
    it: "when LIO does not expel: SAE gets 2, and LIO 1 for placing influence",
    yes: { lio: false },
    story: `
      points:lio:2
      points:sae:2
      points:lio:1
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "after Second Chechen War: SAE gets 3",
    before: ["e1-sae-004"],
    yes: { lio: false },
    story: `
      points:lio:2
      points:sae:3
      points:lio:1
      points:lio:2
      points:sae:2
    `,
  },
]);
