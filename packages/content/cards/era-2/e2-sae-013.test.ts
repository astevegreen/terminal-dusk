// e2-sae-013 Chinese Anti-Satellite Test 2007: SAE gets 2 points, then each side's spends are worth 1 less for the turn.
// It no longer draws, and no longer moves Escalation.
import { describeCard } from "../../src/test/describeCard.ts";

describeCard("e2-sae-013", "Chinese Anti-Satellite Test 2007", [
  {
    it: "gives SAE its 2 points in full, then both sides' later spends are worth 1 less; Escalation does not rise",
    map: true,
    story: `
      points:lio:2
      points:sae:2
      mod:both:-1:min1
      points:lio:1
      points:sae:1
      escalation:2:1
    `,
  },
]);
