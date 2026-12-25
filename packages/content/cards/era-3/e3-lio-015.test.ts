// e3-lio-015 Revolution of Dignity 2014: LIO adds 3 influence in Ukraine and gets 1 point, then SAE chooses whether to
// stir unrest in the east: yes adds 2 SAE influence in Ukraine, no adds 2 in Crimea. There is no draw.
import { expect, it } from "vitest";
import { describeSixRegionCard, eventsOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-lio-015.json" with { type: "json" };

const EAST = "influence:sae:ukraine:+2";
const CRIMEA = "influence:sae:crimea:+2";

/** LIO plays it: the revolution, SAE's answer, then the rest of the turn. */
const revolution = (answer: string) => `
  influence:lio:ukraine:+3
  points:lio:1
  ${answer}
  points:sae:2
  points:lio:2
  points:sae:2
  escalation:2:1
`;

describeSixRegionCard(card, [
  { it: "when SAE stirs unrest: it adds 2 in Ukraine", yes: { sae: true }, story: revolution(EAST) },
  { it: "when SAE does not: it adds 2 in Crimea", yes: { sae: false }, story: revolution(CRIMEA) },
  {
    it: "when SAE plays it for points, SAE is still the side that chooses",
    saePlaysForPoints: true,
    yes: { sae: false },
    story: `
      points:lio:2
      influence:lio:ukraine:+3
      points:lio:1
      ${CRIMEA}
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

it.each([true, false])("e3-lio-015: when SAE says %s, nothing is drawn", (sae) => {
  const events = eventsOnSixRegionMap(card, { yes: { sae }, draw: 1, resilient: true });
  expect(events.map((e) => e.kind).filter((kind) => kind === "contingencyDrawn" || kind === "abilityRedraw")).toEqual(
    [],
  );
});
