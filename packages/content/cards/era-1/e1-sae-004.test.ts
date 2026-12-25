// e1-sae-004 Second Chechen War 1999: SAE adds 1 influence each in Georgia and Azerbaijan, gets 2 points in Eastern
// Europe and Central Asia (1 when LIO plays it), Escalation rises by 1 and the tag is set. It reads no tag and takes no
// influence away.
import { expect, it } from "vitest";
import { describeCard } from "../../src/test/describeCard.ts";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-004.json" with { type: "json" };

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: the influence, 2 points, Escalation up 1 and the tag",
    story: `
      points:lio:2
      influence:sae:georgia:+1
      influence:sae:azerbaijan:+1
      points:sae:2
      escalation:2:3
      lasting:Second Chechen War
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "with SAE already there: it adds 1 on top",
    board: [{ country: "georgia", lio: 1, sae: 2 }],
    story: `
      points:lio:2
      influence:sae:georgia:+1
      influence:sae:azerbaijan:+1
      points:sae:2
      escalation:2:3
      lasting:Second Chechen War
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

// The test map has neither country, so the two changes do nothing there and the card goes on.
describeCard("e1-sae-004", "Second Chechen War 1999 played by LIO", [
  {
    it: "for points: SAE gets 1 point instead of 2, and the rest is the same",
    map: true,
    rival: "points",
    story: `
      points:sae:1
      escalation:2:3
      lasting:Second Chechen War
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
  {
    it: "as LIO's lead card: SAE gets 1 point instead of 2",
    map: true,
    rival: "opening",
    story: `
      points:sae:1
      escalation:2:3
      lasting:Second Chechen War
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:3:2
    `,
  },
]);

it("e1-sae-004: the points are limited to Eastern Europe and Central Asia, whoever plays it", () => {
  const spend = (amount: number) => [
    { op: "spendPoints", side: "sae", amount, in: { regions: ["eastern-europe-central-asia"] } },
  ];
  expect(card.effect[2]).toEqual({
    op: "if",
    cond: { op: "playedBy", side: "lio" },
    then: spend(1),
    else: spend(2),
  });
});

it("e1-sae-004 is SAE's Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 3, "Second Chechen War 1999"]);
});
