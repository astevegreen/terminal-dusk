// The status strip is tall enough for its three stacked lines on a large screen (follow-up from #1224). The turn, the era
// and Credibility fit 52 px only with the design's font; Segoe UI (Windows) draws taller letter boxes and "Turn 4 of 10"
// was cut by about 2 px at the top of the screen (replayEras.e2e.ts at 1280x800; CI's Linux has no such font). The strip
// keeps 4 px more than the three lines need.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { srcPath, withoutComments } from "./cssReader.ts";

const css = withoutComments(readFileSync(srcPath("game/gameScreen.css"), "utf8"));
const large = css.slice(css.indexOf("@media (min-width: 1200px)"));

describe("the status strip on a large screen", () => {
  it("is at least 56 design pixels tall, so wider fonts do not cut its turn line", () => {
    const height = /--game-top-h:\s*calc\((\d+) \* var\(--ui-px\)\)/.exec(large)?.[1];
    expect(Number(height)).toBeGreaterThanOrEqual(56);
  });
});
