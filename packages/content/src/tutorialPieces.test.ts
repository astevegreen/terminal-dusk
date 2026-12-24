// Which piece of the screen each tutorial step explains (#781; docs/design/screen-layout.md, "Tutorial coach"). A
// piece is optional: left out, the coach sits in its fixed place with no ring. The schema checks the form; this
// checks it against the map the lesson is played on, and that the thin banner is named only where it asks the
// learner something.
import { describe, expect, it } from "vitest";
import { SIX_REGION_MAP_SCENARIO } from "./sixRegionMapScenario.ts";
import { TUTORIAL_LESSONS } from "./tutorialLessons.ts";

const map = SIX_REGION_MAP_SCENARIO.map!;
const regions = new Set(map.regions.map((r) => r.id));
const countries = new Set(map.countries.map((c) => c.id));

const everyStep = TUTORIAL_LESSONS.flatMap((lesson) =>
  lesson.chapters.flatMap((chapter) =>
    chapter.steps.map((step, i) => [`${lesson.id}, ${chapter.id}, step ${i + 1}`, step] as const),
  ),
);

describe("the piece each tutorial step explains (#781)", () => {
  it.each(everyStep)("%s names a piece that is on the game screen, or none", (_name, step) => {
    const { piece, when } = step;
    if (piece === undefined) return;
    if (typeof piece === "string") {
      // The thin banner asks only when a decision of the learner's waits; otherwise it holds the newest log line.
      if (piece === "banner") expect(when).toMatchObject({ decision: expect.any(String), side: "lio" });
      return;
    }
    if ("region" in piece) expect(regions).toContain(piece.region);
    else expect(countries).toContain("inReach" in piece ? piece.inReach : piece.country);
  });

  it("gives the real lesson's steps their pieces, in order; none where a step is about no one piece", () => {
    const real = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
    const pieces = real.chapters.map((c) => [c.id, c.steps.map((s) => s.piece ?? null)]);
    expect(pieces).toEqual([
      ["goal", ["status"]],
      ["bid", [null]],
      ["placing", [null]],
      ["lead-card", ["hand"]],
      ["event", [null]],
      ["points", ["hand", { inReach: "mexico" }]],
      ["rival-card", ["hand"]],
      ["order", ["banner"]],
      ["intervene", [null]],
    ]);
    const tips = real.after!.tips.filter((t) => t.piece !== undefined).map((t) => [t.id, t.piece]);
    expect(tips).toEqual([
      ["closed-regions", "status"],
      ["crisis", "status"],
    ]);
  });
});
