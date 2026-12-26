// e3-sae-014 South China Sea Islands 2013-16: SAE adds 1 influence each in Taiwan and Japan, then LIO chooses whether
// to sail past. Yes: a draw from LIO's deck; 4 or more, LIO adds 1 in Taiwan; otherwise the score moves 1 towards SAE.
// No: nothing more.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-sae-014.json" with { type: "json" };

/** SAE plays it: the islands, then what LIO's answer brings, then the rest of the turn. */
const islands = (answer: string) => `
  points:lio:2
  influence:sae:taiwan:+1
  influence:sae:japan:+1
  ${answer}
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** LIO plays it for points: the card's event first, then LIO's points. */
const playedByLio = (answer: string) => `
  influence:sae:taiwan:+1
  influence:sae:japan:+1
  ${answer}
  points:lio:2
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when LIO lets it stand: nothing is drawn and nothing more happens", yes: { lio: false }, story: islands("") },
  {
    it: "when LIO sails past and draws a 3: the score moves 1 towards SAE",
    yes: { lio: true },
    draw: 3,
    story: islands("draw:lio:3\n score:0:1"),
  },
  {
    it: "when LIO sails past and draws a 4: LIO adds 1 influence in Taiwan",
    yes: { lio: true },
    draw: 4,
    story: islands("draw:lio:4\n influence:lio:taiwan:+1"),
  },
  {
    // The draw is from the rival's deck in SAE's play (owner, 26 Nov 2026: "No redraw").
    it: "when SAE plays it, LIO's Resilient institutions does not redraw LIO's 1",
    resilient: true,
    yes: { lio: true },
    draws: [1, 4],
    story: islands("draw:lio:1\n score:0:1"),
  },
  {
    // LIO's play, a draw from LIO's own deck for LIO's choice (docs/design/contingency-deck.md, "Whose bonuses apply").
    it: "when LIO plays it, LIO's Resilient institutions redraws LIO's 1",
    lioPlaysForPoints: true,
    resilient: true,
    yes: { lio: true },
    draws: [1, 4],
    story: playedByLio("draw:lio:1\n redraw:lio\n draw:lio:4\n influence:lio:taiwan:+1"),
  },
]);
