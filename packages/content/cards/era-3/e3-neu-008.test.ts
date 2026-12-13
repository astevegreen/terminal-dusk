// e3-neu-008 Tariff Shock: one test for each way its effect can play out.
// First a draw from the deck of the side that played the card: on 3 or more, LIO -1 Ops; otherwise the tariffs are
// paused: no LIO penalty. Then SAE chooses: retaliate (SAE 1 and SAE -1 Ops) or hold fire (SAE 1 at turn end).
import { describe, expect, it } from "vitest";
import { describeCard } from "../../src/test/describeCard.ts";
import { playCard } from "../../src/test/playCard.ts";

describeCard("e3-neu-008", "Tariff Shock", [
  {
    it: "when the draw is 3 and SAE says no",
    yes: { sae: false },
    draw: 3,
    story: `
      draw:lio:3
      mod:lio:-1:min1
      triggerSet:turnEnd
      points:sae:2
      points:lio:1
      points:sae:2
      triggerFired:turnEnd
      points:sae:1
    `,
  },
  {
    it: "when the draw is 3 and SAE says yes",
    yes: { sae: true },
    draw: 3,
    story: `
      draw:lio:3
      mod:lio:-1:min1
      points:sae:1
      mod:sae:-1:min1
      points:sae:1
      points:lio:1
      points:sae:1
    `,
  },
  {
    it: "when the draw is 2 and SAE says no, the tariffs are paused",
    yes: { sae: false },
    draw: 2,
    story: `
      draw:lio:2
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:1
    `,
  },
  {
    it: "when the draw is 2 and SAE says yes, the tariffs are paused",
    yes: { sae: true },
    draw: 2,
    story: `
      draw:lio:2
      points:sae:1
      mod:sae:-1:min1
      points:sae:1
      points:lio:2
      points:sae:1
    `,
  },
  {
    it: "when SAE plays it, the draw is from SAE's deck",
    playedBy: "sae",
    yes: { sae: true },
    draw: 6,
    story: `
      points:lio:2
      draw:sae:6
      mod:lio:-1:min1
      points:sae:1
      mod:sae:-1:min1
      points:lio:1
      points:sae:1
    `,
  },
  {
    // A 3 or more is LIO's penalty, so a 1 is LIO's best result: Resilient institutions leaves it, as it leaves the
    // crisis draw (#1201; docs/design/sides.md).
    it: "with Resilient institutions, LIO's 1 stands: a 1 is LIO's best result, so the tariffs are paused",
    resilient: true,
    yes: { sae: false },
    draws: [1, 3],
    story: `
      draw:lio:1
      triggerSet:turnEnd
      points:sae:2
      points:lio:2
      points:sae:2
      triggerFired:turnEnd
      points:sae:1
    `,
  },
]);

describe("e3-neu-008 Tariff Shock: LIO's penalty chance with Resilient institutions", () => {
  it("from a fresh deck of 1 to 6 it is 4 in 6 (about 67%), as without the ability, not 24 in 30 (80%)", () => {
    const values = [1, 2, 3, 4, 5, 6];
    let penalties = 0;
    let games = 0;
    for (const first of values) {
      for (const second of values.filter((v) => v !== first)) {
        const story = playCard("e3-neu-008", { resilient: true, yes: { sae: false }, draws: [first, second] });
        games += 1;
        if (story.includes("mod:lio:-1:min1")) penalties += 1;
      }
    }
    expect([penalties, games]).toEqual([20, 30]);
  });
});
