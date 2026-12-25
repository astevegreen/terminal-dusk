// e1-neu-010 South Africa Votes 1994: both sides secretly court the new government or hold back, then one draw from the
// playing side's deck. A courter adds 3 influence in South Africa on 3 or more; a side that holds back gets 1 point.
// It reads no tag and takes no influence away. The card plays on the six-region map, where South Africa is.
import { describe, expect, it } from "vitest";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../../src/era1.ts";
import { SIX_REGION_MAP_SCENARIO } from "../../src/sixRegionMapScenario.ts";
import { resilientBothAsked, storyLines } from "../../src/test/describeCard.ts";
import { playCardDef } from "../../src/test/playCard.ts";
import { playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-neu-010.json" with { type: "json" };

/** Runs `play` with every card of LIO's deck showing `lio` and every card of SAE's showing `sae`. */
function withDecks<T>(lio: number, sae: number, play: () => T): T {
  const before = SIX_REGION_MAP_SCENARIO.contingency;
  const deck = (value: number) => [value, value, value];
  SIX_REGION_MAP_SCENARIO.contingency = { lio: deck(lio), sae: deck(sae), world: deck(1) };
  try {
    return play();
  } finally {
    if (before === undefined) delete SIX_REGION_MAP_SCENARIO.contingency;
    else SIX_REGION_MAP_SCENARIO.contingency = before;
  }
}

const ANSWERS = [
  { lio: true, sae: true },
  { lio: true, sae: false },
  { lio: false, sae: true },
  { lio: false, sae: false },
];
const said = (yes: boolean) => (yes ? "courts" : "holds back");

/** The story LIO's play should tell: each side in turn gets its point, or its influence when the draw is 3 or more. */
function expected(draw: number, yes: { lio: boolean; sae: boolean }): string[] {
  const answered = (side: "lio" | "sae"): string[] => {
    if (!yes[side]) return [`points:${side}:1`];
    return draw >= 3 ? [`influence:${side}:south-africa:+3`] : [];
  };
  const event = [`draw:lio:${draw}`, ...answered("lio"), ...answered("sae")];
  return [...event, "points:sae:2", "points:lio:2", "points:sae:2", "escalation:2:1"];
}

describe("e1-neu-010 South Africa Votes 1994 on the six-region map", () => {
  for (const draw of [1, 2, 3, 4, 6]) {
    for (const yes of ANSWERS) {
      it(`LIO ${said(yes.lio)}, SAE ${said(yes.sae)}, and LIO's draw is ${draw}`, () => {
        const told = withDecks(draw, 1, () => playOnSixRegionMap(card, { yes }));
        expect(told).toEqual(expected(draw, yes));
      });
    }
  }

  it("adds its 3 on top of what is there, and takes nothing from the rival", () => {
    const board = [{ country: "south-africa", lio: 1, sae: 2 }];
    const told = withDecks(3, 1, () => playOnSixRegionMap(card, { board, yes: { lio: true, sae: false } }));
    expect(told).toEqual(expected(3, { lio: true, sae: false }));
  });
});

// A neutral card does the same whoever plays it, but the draw is from that side's deck. Played on the test map, which
// lacks South Africa, so a courter's influence does not show there.
describe("e1-neu-010 South Africa Votes 1994 played by SAE", () => {
  for (const draw of [2, 3]) {
    for (const yes of ANSWERS) {
      it(`LIO ${said(yes.lio)}, SAE ${said(yes.sae)}: the draw of ${draw} is from SAE's deck`, () => {
        const def = cardDef(cardSchema.parse(card));
        const points = (["lio", "sae"] as const).filter((side) => !yes[side]).map((side) => `points:${side}:1`);
        const told = playCardDef(def, { playedBy: "sae", map: true, yes, draw });
        const after = ["points:lio:2", "points:sae:2", "escalation:2:1"];
        expect(told).toEqual(["points:lio:2", `draw:sae:${draw}`, ...points, ...after]);
      });
    }
  }
});

// Resilient institutions (#1201) leaves LIO's 1 alone when a 1 is LIO's best result: when LIO's own answer brings it
// nothing from a higher number. Played on the test map, which lacks South Africa, so the influence does not show.
describe("e1-neu-010 South Africa Votes 1994 with Resilient institutions", () => {
  const test = (yesYes: string, yesNo: string, noYes: string, noNo: string) => ({ yesYes, yesNo, noYes, noNo });
  const rest = "\n points:sae:2\n points:lio:2\n points:sae:2\n escalation:2:1";
  const stories = (draw: number) =>
    test(
      `draw:lio:${draw}${rest}`,
      `draw:lio:${draw}\n points:sae:1${rest}`,
      `draw:lio:${draw}\n points:lio:1${rest}`,
      `draw:lio:${draw}\n points:lio:1\n points:sae:1${rest}`,
    );
  for (const then of [2, 3]) {
    for (const one of resilientBothAsked(stories(1), stories(then), then, ["noYes", "noNo"])) {
      const { it: title, story, ...options } = one;
      it(`${title} (then ${then})`, () => {
        const def = cardDef(cardSchema.parse(card));
        expect(playCardDef(def, { ...options, map: true })).toEqual(storyLines(story));
      });
    }
  }
});

it("e1-neu-010 is a neutral Ops 2 card, named with its year", () => {
  expect([card.id, card.affiliation, card.ops, card.text.name]).toEqual([
    "e1-neu-010",
    "neutral",
    2,
    "South Africa Votes 1994",
  ]);
});
