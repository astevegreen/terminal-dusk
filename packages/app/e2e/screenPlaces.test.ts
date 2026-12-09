// Where three pieces of the game screen sit, guarded by reading the stylesheets from disk (Vitest hands a test an empty
// file for an imported stylesheet): the Contingency draw card in a game without a map, the region header while an end
// panel shows, and the end panel's scrolling for the gift code area. The browser's half is endPanels.e2e.ts and
// giftPanel.e2e.ts.
import { describe, expect, it } from "vitest";
import { srcPath, withoutComments } from "./cssReader.ts";
import { readFileSync } from "node:fs";

const css = (name: string): string => withoutComments(readFileSync(srcPath(name), "utf8")).replaceAll(/\s+/g, " ");

describe("the Contingency draw card in a game without a map", () => {
  const draw = css("game/contingencyDraw.css");
  it("takes the open area above the strip, not the one-line map row", () => {
    expect(draw).toContain(".game.game-no-map > .deck-draw { grid-row: map-start / banner-end; }");
  });
  it("stays above the answers when there are some", () => {
    expect(draw).toContain(
      ".game.game-no-map:has(> .game-banner:not(:empty)) > .deck-draw { margin-bottom: var(--game-banner-h); }",
    );
  });
});

describe("the end panels", () => {
  const panels = css("game/endPanels.css");
  it("hide the region header while one shows, keeping its room", () => {
    expect(panels).toContain(
      '.game:has(.end-panel) .dm[data-mode="map"]:has(.dm-world[data-whole]) > .dm-header { visibility: hidden; }',
    );
  });
  it("scroll inside themselves when the gift code area makes them too tall", () => {
    expect(panels).toMatch(/overflow-y: auto;/);
    expect(panels).not.toMatch(/\.game \.end-panel \{[^}]*overflow: hidden/);
  });
});
