// e2-sae-014 Russia-Georgia War 2008: LIO loses 1 influence in Georgia and SAE adds 2, then SAE gets 2 points (3 if
// Second Chechen War or precedent set is lasting), then LIO chooses whether to stand by Georgia: yes adds 2 there, no
// adds 1 in Poland. Precedent set comes from Kosovo Declares Independence, when LIO recognises Kosovo.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-sae-014.json" with { type: "json" };

const GEORGIA = [{ country: "georgia", lio: 2, sae: 0 }];
const STANDS = "influence:lio:georgia:+2";
const BACKS_OFF = "influence:lio:poland:+1";

/** SAE plays it: the war, SAE's points, then LIO's answer. `escalation` is where the turn starts. */
const war = (points: number, answer: string, escalation = "2:1") => `
  points:lio:2
  influence:lio:georgia:-1
  influence:sae:georgia:+2
  points:sae:${points}
  ${answer}
  points:lio:2
  points:sae:2
  escalation:${escalation}
`;

describeSixRegionCard(card, [
  { it: "when LIO stands by Georgia: it adds 2 there", board: GEORGIA, yes: { lio: true }, story: war(2, STANDS) },
  { it: "when LIO does not: it adds 1 in Poland", board: GEORGIA, yes: { lio: false }, story: war(2, BACKS_OFF) },
  {
    it: "when LIO has nothing in Georgia, it loses nothing and the war goes on",
    yes: { lio: false },
    story: `
      points:lio:2
      influence:sae:georgia:+2
      points:sae:2
      ${BACKS_OFF}
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "after the Second Chechen War, SAE gets 3 points",
    before: ["e1-sae-004"],
    board: GEORGIA,
    yes: { lio: false },
    story: war(3, BACKS_OFF),
  },
  {
    it: "after LIO recognised Kosovo, which set precedent set, SAE gets 3 points",
    before: [{ card: "e2-neu-007", yes: { lio: true } }],
    board: GEORGIA,
    yes: { lio: false },
    // Kosovo's turn raises no Escalation, so this one starts a step lower.
    story: war(3, BACKS_OFF, "1:0"),
  },
  {
    it: "after LIO did not recognise Kosovo, no precedent is set and SAE gets 2 points",
    before: [{ card: "e2-neu-007", yes: { lio: false } }],
    board: GEORGIA,
    yes: { lio: false },
    story: war(2, BACKS_OFF, "1:0"),
  },
]);
