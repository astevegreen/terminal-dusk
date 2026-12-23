// The tutorial's lines for when no country is open to an intervention or a realignment (owner, 23 Dec 2026), against
// the words docs/design/tutorial.md records.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TUTORIAL_LESSONS } from "./tutorialLessons.ts";

const doc = readFileSync(new URL("../../../docs/design/tutorial.md", import.meta.url), "utf8").replace(/\s+/g, " ");
/** The doc's example numbers for the slots these lines use. */
const EXAMPLE: Record<string, string> = {
  "{cardPoints:e1-lio-006}": "4",
  "{cardPoints:e1-lio-002}": "2",
  "{pointsBefore:e1-sae-008}": "1",
  "{pointsAfter:e1-sae-008}": "2",
};
const fill = (line: string): string =>
  Object.entries(EXAMPLE).reduce((text, [slot, value]) => text.replaceAll(slot, value), line);

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
const lines = (say: string | readonly string[]): string[] => [say].flat().map(fill);
/** A step's own last line, and the last line and `allow` of its first variant, which must be the no-target one. */
const noTarget = (chapter: string, index: number) => {
  const step = lesson.chapters.find((c) => c.id === chapter)!.steps[index]!;
  const variant = step.variants![0]!;
  expect(variant.if).toEqual([{ kind: "noOpenTarget", side: "lio" }]);
  return { own: lines(step.say).at(-1)!, said: lines(variant.say).at(-1)!, allow: variant.allow };
};
const place = [{ kind: "chooseAction", action: "place" }];

describe("the coach when no country is open to an intervention or a realignment", () => {
  it.each([
    ["rival-cards", 1],
    ["intervene", 1],
    ["intervene", 2],
    ["escalation-realign", 0],
  ] as const)("%s step %i says the design doc's words", (chapter, index) => {
    expect(doc).toContain(`"${noTarget(chapter, index).said}"`);
  });

  it("chapter 3 keeps the Credibility rule and ends with the doc's words", () => {
    const { own, said } = noTarget("rival-cards", 0);
    const at = said.indexOf("This is your last play of the turn");
    expect(own.startsWith(said.slice(0, at))).toBe(true);
    expect(doc).toContain(`"${said.slice(at)}"`);
  });

  it("chapter 3's Escalation line and chapter 5's draw rules keep their words", () => {
    const escalation = noTarget("rival-cards", 2);
    expect(escalation.said.startsWith(`${escalation.own} `)).toBe(true);
    expect(doc).toContain(`"${escalation.said.slice(escalation.own.length + 1)}"`);
    const realign = noTarget("escalation-realign", 1);
    const rules = realign.own.replace("Both sides draw.", "");
    expect(realign.said.endsWith(rules)).toBe(true);
    expect(doc).toContain(`"${realign.said.slice(0, -rules.length)}"`);
  });

  it("allows placing, where the step would have asked for an intervention or a realignment", () => {
    for (const [chapter, index] of [
      ["rival-cards", 2],
      ["intervene", 2],
      ["escalation-realign", 1],
    ] as const)
      expect(noTarget(chapter, index).allow).toEqual(place);
  });
});
