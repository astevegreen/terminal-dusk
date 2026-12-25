// e2-lio-012 Euro Cash 2002: LIO gets 1 point; with Union founded lasting, 1 more after each of LIO's later plays.
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-lio-012", "Euro Cash 2002", [
  {
    it: "without Union founded: LIO gets 1 point, and nothing more",
    story: `
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "after Maastricht Treaty: 1 more point after LIO's later play, none after SAE's",
    before: ["e1-lio-001"],
    story: `
      points:lio:1
      triggerSet:cardPlayed
      points:sae:2
      points:lio:2
      triggerFired:cardPlayed
      points:lio:1
      points:sae:2
    `,
  },
  {
    it: "after Maastricht Treaty, as SAE's lead card: the lead cards pay nothing, both of LIO's later plays do",
    before: ["e1-lio-001"],
    rival: "opening",
    story: `
      points:lio:1
      triggerSet:cardPlayed
      points:lio:2
      triggerFired:cardPlayed
      points:lio:1
      points:sae:2
      points:lio:2
      triggerFired:cardPlayed
      points:lio:1
      points:sae:2
    `,
  },
]);
