// e1-neu-003 Ruble Default 1998: LIO gets 1 point, then SAE chooses. A default gives SAE 2 points and then LIO 1 more
// for placing influence; otherwise SAE gets 1 point. It draws nothing, reads no tag and takes no influence away.
import { expect, it } from "vitest";
import { describeCard } from "../../src/test/describeCard.ts";
import card from "./e1-neu-003.json" with { type: "json" };

describeCard("e1-neu-003", "Ruble Default 1998", [
  {
    it: "when SAE says yes: LIO's point, SAE's 2, then LIO's placing point",
    yes: { sae: true },
    story: `
      points:lio:1
      points:sae:2
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE says no: LIO's point, then SAE's 1",
    yes: { sae: false },
    story: `
      points:lio:1
      points:sae:1
      points:sae:2
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it and says yes: LIO still gets its points first and last",
    playedBy: "sae",
    yes: { sae: true },
    story: `
      points:lio:2
      points:lio:1
      points:sae:2
      points:lio:1
      points:lio:2
      points:sae:2
    `,
  },
  {
    it: "when SAE plays it and says no",
    playedBy: "sae",
    yes: { sae: false },
    story: `
      points:lio:2
      points:lio:1
      points:sae:1
      points:lio:2
      points:sae:2
    `,
  },
]);

it("e1-neu-003: only LIO's second point is for placing influence alone", () => {
  const spends = JSON.stringify(card.effect).match(/\{"op":"spendPoints"[^}]*\}/g);
  expect(spends).toEqual([
    '{"op":"spendPoints","side":"lio","amount":1}',
    '{"op":"spendPoints","side":"sae","amount":2}',
    '{"op":"spendPoints","side":"lio","amount":1,"placeOnly":true}',
    '{"op":"spendPoints","side":"sae","amount":1}',
  ]);
});

it("e1-neu-003 is a neutral Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "Ruble Default 1998"]);
});
