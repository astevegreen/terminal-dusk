// e2-lio-008 Smartphones and Social Networks 2007: LIO gets 2 points, then SAE lets the platforms in (LIO sees SAE's
// hand, then each side gets 1 point, LIO first) or does not (nothing more).
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-lio-008", "Smartphones and Social Networks 2007", [
  {
    it: "when SAE lets the platforms in: LIO sees SAE's hand, then LIO and SAE get 1 point each",
    yes: { sae: true },
    story: `
      points:lio:2
      reveal:sae
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE does not: only LIO's 2 points",
    yes: { sae: false },
    story: `
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
]);
