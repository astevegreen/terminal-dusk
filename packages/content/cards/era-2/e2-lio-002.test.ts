// e2-lio-002 Article 5 Invoked 2001: SAE offers help (Escalation drops, SAE gets 1 point for placing influence, then
// LIO gets 2 points) or does not (LIO gets 1 point).
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-lio-002", "Article 5 Invoked 2001", [
  {
    it: "when SAE offers help: Escalation drops by 1, SAE places 1, then LIO gets 2",
    map: true,
    yes: { sae: true },
    story: `
      escalation:2:1
      points:sae:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
  {
    it: "when SAE does not: LIO gets 1, and Escalation does not move",
    map: true,
    yes: { sae: false },
    story: `
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);
