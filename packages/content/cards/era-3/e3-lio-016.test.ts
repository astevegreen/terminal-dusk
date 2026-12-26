// e3-lio-016 Rise and Fall of the Caliphate 2014-19: each side loses 1 influence in Iraq and LIO adds 2 there, then LIO
// arms the Kurdish forces (3 in Syria, 1 for SAE in Turkey) or gets 1 point. With proxy war lasting, SAE adds 1 in Syria.
// The influence shows on the six-region map. The proxy war cases play Syrian Intervention first.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-016.json" with { type: "json" };

const IRAQ = [{ country: "iraq", lio: 1, sae: 2 }];
const RISE = `
  influence:lio:iraq:-1
  influence:sae:iraq:-1
  influence:lio:iraq:+2
`;
const ARMS = `
  influence:lio:syria:+3
  influence:sae:turkey:+1
`;
const DECLINES = "points:lio:1";
const PROXY = "influence:sae:syria:+1";

/** LIO plays it: Iraq, the answer, what proxy war adds, the rest of the turn (Escalation is lower after an earlier turn). */
const caliphate = (answer: string, proxy = "", iraq = RISE) => `
  ${iraq}
  ${answer}
  ${proxy}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:${proxy === "" ? "2:1" : "1:0"}
`;

describeSixRegionCard(card, [
  {
    it: "without proxy war, when LIO arms the Kurdish forces: 3 in Syria, and SAE adds 1 in Turkey",
    board: IRAQ,
    yes: { lio: true },
    story: caliphate(ARMS),
  },
  {
    it: "without proxy war, when LIO does not: it gets 1 point",
    board: IRAQ,
    yes: { lio: false },
    story: caliphate(DECLINES),
  },
  {
    it: "after Syrian Intervention, when LIO arms the Kurdish forces: SAE also adds 1 in Syria",
    before: ["e3-sae-008"],
    board: IRAQ,
    yes: { lio: true },
    story: caliphate(ARMS, PROXY),
  },
  {
    it: "after Syrian Intervention, when LIO does not: it gets 1 point, and SAE adds 1 in Syria",
    before: ["e3-sae-008"],
    board: IRAQ,
    yes: { lio: false },
    story: caliphate(DECLINES, PROXY),
  },
  {
    it: "when Iraq is empty, neither side loses anything there",
    yes: { lio: false },
    story: caliphate(DECLINES, "", "influence:lio:iraq:+2"),
  },
  {
    it: "when SAE plays it for points, LIO still chooses",
    saePlaysForPoints: true,
    board: IRAQ,
    yes: { lio: true },
    story: `
      points:lio:2
      ${RISE}
      ${ARMS}
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);
