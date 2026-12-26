// ef-neu-003 Hormuz Closed 2026: LIO loses 2 influence in Japan, then chooses whether to escort the tankers. Yes: LIO
// adds 3 in Saudi Arabia and SAE 2 in Taiwan. No: SAE adds 3 in Iran and LIO gets 1 point. Last, the playing side gets 2
// points for placing influence.
import { expect, it } from "vitest";
import { offersOnSixRegionMap, playOnSixRegionMap } from "../../src/test/playOnSixRegionMap.ts";
import card from "./ef-neu-003.json" with { type: "json" };

type Side = "lio" | "sae";
const JAPAN = [{ country: "japan", lio: 3, sae: 0 }];
const YES = ["influence:lio:japan:-2", "influence:lio:saudi-arabia:+3", "influence:sae:taiwan:+2"];
const NO = ["influence:lio:japan:-2", "influence:sae:iran:+3", "points:lio:1"];

/** The card's own lines: from its first one, `count` of them, past what the other side played before it. */
function cardLines(by: Side, yes: boolean, count: number): string[] {
  const lines = playOnSixRegionMap(card, { board: JAPAN, playedBy: by, yes: { lio: yes } });
  const from = lines.indexOf("influence:lio:japan:-2");
  return lines.slice(from, from + count);
}

it.each<Side>(["lio", "sae"])("ef-neu-003: when LIO escorts and %s played it, then that side gets 2 points", (by) => {
  const lines = cardLines(by, true, YES.length + 1);
  expect(lines).toEqual([...YES, `points:${by}:2`]);
});

it.each<Side>(["lio", "sae"])(
  "ef-neu-003: when LIO stays away and %s played it, LIO's 1 point, then 2 points",
  (by) => {
    const lines = playOnSixRegionMap(card, { board: JAPAN, playedBy: by, yes: { lio: false } });
    const from = lines.indexOf(NO[0]!);
    expect(lines.slice(from, from + 3)).toEqual(NO);
    // LIO's point places before the playing side's two.
    const after = lines.slice(from + 3);
    expect(after.find((line) => line.startsWith("points:"))).toBe(`points:${by}:2`);
  },
);

it.each<[number, string[]]>([
  [1, ["influence:lio:japan:-1"]],
  [0, []],
])("ef-neu-003: LIO with %d influence in Japan loses no more than that", (lio, lost) => {
  const lines = playOnSixRegionMap(card, { board: [{ country: "japan", lio, sae: 0 }], yes: { lio: true } });
  expect(lines.filter((line) => line.startsWith("influence:lio:japan:-"))).toEqual(lost);
});

it.each<Side>(["lio", "sae"])("ef-neu-003: the 2 points of %s, who played it, only place influence", (by) => {
  // The rival is in Mexico, where a point used as the side likes could intervene.
  const rival = by === "lio" ? { lio: 0, sae: 1 } : { lio: 1, sae: 0 };
  const board = [{ country: "mexico", ...rival }, ...JAPAN];
  const offers = offersOnSixRegionMap(card, { board, playedBy: by, yes: { lio: true } });
  const own = offers.filter((offer) => offer.side === by);
  expect(own.length).toBeGreaterThan(0);
  for (const offer of own) {
    expect(offer.answers.filter((answer) => answer.startsWith("intervene"))).toEqual([]);
    expect(offer.answers).not.toContain("realign");
  }
});
