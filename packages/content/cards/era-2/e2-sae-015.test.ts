// e2-sae-015 China Goes to Africa 2006: SAE adds 2 influence in Nigeria and 2 in South Africa, then LIO chooses whether
// to match the offer. Yes: LIO adds 2 in Nigeria and SAE 1 more in South Africa. No: LIO gets 1 point that only places
// influence.
import { expect, it } from "vitest";
import { atCardPoints, describeBoardCard, without } from "../../src/test/boardCard.ts";
import card from "./e2-sae-015.json" with { type: "json" };

const offer = (answer: string) => `
  points:lio:2
  influence:sae:nigeria:+2
  influence:sae:south-africa:+2
  ${answer}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeBoardCard(card, [
  {
    it: "when LIO matches the offer: it adds 2 in Nigeria, and SAE 1 more in South Africa",
    yes: { lio: true },
    story: offer("influence:lio:nigeria:+2\n influence:sae:south-africa:+1"),
  },
  { it: "when LIO does not: it gets 1 point", yes: { lio: false }, story: offer("points:lio:1") },
]);

it("e2-sae-015: LIO's point only places influence, so an intervention it could otherwise make is refused", () => {
  const options = { yes: { lio: false }, board: [{ country: "nigeria", lio: 1, sae: 0 }] };
  const free = atCardPoints(without(card, "placeOnly"), "lio", options);
  const intervene = free.answers.find((a) => a.kind === "chooseAction" && a.action === "intervene")!;
  expect(free.takes(intervene)).toBe(true);
  const limited = atCardPoints(card, "lio", options);
  expect(limited.takes(intervene)).toBe(false);
  expect(limited.answers.every((a) => a.kind === "placeInfluence")).toBe(true);
});
