// e2-lio-004 ABM Treaty Withdrawal 2001: LIO leaves the treaty (Escalation rises only when LIO played the card; LIO
// gets 3 points, and SAE 1 for placing influence at the end of the turn) or stays (LIO gets 2, Escalation drops).
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-lio-004", "ABM Treaty Withdrawal 2001", [
  {
    it: "when LIO plays it and leaves: Escalation rises before LIO's 3 points, and SAE places 1 at turn end",
    map: true,
    yes: { lio: true },
    story: `
      escalation:2:3
      points:lio:3
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:1
      escalation:3:2
    `,
  },
  {
    it: "when SAE plays it and LIO leaves: Escalation does not rise",
    map: true,
    rival: "points",
    yes: { lio: true },
    story: `
      points:lio:3
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:1
      escalation:2:1
    `,
  },
  {
    it: "when LIO stays: LIO gets 2 points, and Escalation drops by 1",
    map: true,
    yes: { lio: false },
    story: `
      points:lio:2
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
  },
]);
