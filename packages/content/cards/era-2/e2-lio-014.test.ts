// e2-lio-014 Fall of the Taliban 2001: LIO adds 3 in Afghanistan, then a draw from LIO's deck (the World deck when SAE
// plays it), 1 more after Embassy Bombings, says who adds 2 in Pakistan: LIO on 4 or more, otherwise SAE.
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import type { SixRegionCase } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e2-lio-014.json" with { type: "json" };

const told = (drawn: string, gains: "lio" | "sae") => `
  influence:lio:afghanistan:+3
  ${drawn}
  influence:${gains}:pakistan:+2
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

/** The same draw without and after Embassy Bombings. */
const drawn = (draw: number, gains: "lio" | "sae", tagged: boolean): SixRegionCase => ({
  it: `${tagged ? "after" : "without"} Embassy Bombings, a ${draw}: ${gains === "lio" ? "LIO" : "SAE"} adds 2`,
  draw,
  ...(tagged ? { before: ["e1-neu-011"] } : {}),
  story: told(`draw:lio:${draw}`, gains),
});

describeSixRegionCard(card, [
  drawn(3, "sae", false),
  drawn(4, "lio", false),
  drawn(2, "sae", true),
  drawn(3, "lio", true),
  {
    it: "when SAE plays it for points, the draw is from the World deck",
    saePlaysForPoints: true,
    draw: 4,
    story: `
      points:lio:2
      influence:lio:afghanistan:+3
      draw:world:4
      influence:lio:pakistan:+2
      points:sae:3
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);
