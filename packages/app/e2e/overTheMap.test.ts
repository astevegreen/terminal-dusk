// What lies over the map picture (#783, part 3): the lists in overTheMap.ts name every setting the map draws over its
// picture, and the arithmetic that checks them is right. The picture's own brightest and darkest colour, and each
// theme's contrast against them, are read in the browser (overTheMap.e2e.ts): a canvas is needed to read the picture.
import { describe, expect, it } from "vitest";
import { THEMES } from "../src/game/themes/eraTheme.ts";
import { OVER_THE_MAP, themeSettings, valueOf } from "./contrastList.ts";
import { parseColour } from "./cssReader.ts";
import {
  DECORATION,
  extremesOf,
  LAYERS,
  MAP_PAIRS,
  mapExtremes,
  NAMED,
  TONES,
  worstOverMap,
  worstTone,
  type Extremes,
} from "./overTheMap.ts";

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const BLACK = { r: 0, g: 0, b: 0, a: 1 };
const WORST_CASE: Extremes = { brightest: WHITE, darkest: BLACK };

describe("the settings drawn over the map", () => {
  it("are each named once in a list: a layer, a text or mark on a backing, a two-tone mark or a decoration", () => {
    expect(OVER_THE_MAP.filter((name) => !NAMED.includes(name))).toEqual([]);
    expect(LAYERS.filter((name) => !OVER_THE_MAP.includes(name))).toEqual([]);
    expect(DECORATION.filter((name) => !OVER_THE_MAP.includes(name))).toEqual([]);
  });

  for (const theme of THEMES) {
    const settings = themeSettings(theme);

    it(`give the ${theme} theme a see-through backing with a least opacity of its own, above 0`, () => {
      const opacity = Number(valueOf(settings, "--map-backing-opacity"));
      expect(opacity > 0 && opacity <= 1, `${theme} --map-backing-opacity ${opacity}`).toBe(true);
      expect(settings.has("--map-backing-opacity")).toBe(true);
    });

    it(`read in the ${theme} theme: every setting the lists name is a colour the check can read`, () => {
      const names = new Set([
        ...MAP_PAIRS.flatMap((p) => [p.fg, ...p.on]),
        ...TONES.flatMap((t) => [t.main, ...t.beside]),
      ]);
      for (const name of [...names].flatMap((n) => n.split("/"))) {
        const value = valueOf(settings, name);
        const ok = /-opacity$/.test(name)
          ? Number.isFinite(Number(value))
          : parseColour(value) !== null || /gradient\(/.test(value);
        expect(ok, `${theme} ${name}: ${value}`).toBe(true);
      }
    });
  }
});

describe("the arithmetic", () => {
  it("fails a text whose backing is fully see-through over a bright map, and passes it with an opaque dark one", () => {
    const theme = new Map([
      ["--game-bg", "#000000"],
      ["--map-region-text-on-picture", "#ffffff"],
      ["--map-label-backing", "#000000"],
      ["--map-backing-opacity", "0"],
    ]);
    const pair = MAP_PAIRS.find((p) => p.fg === "--map-region-text-on-picture")!;
    expect(worstOverMap(theme, pair, WORST_CASE)).toBeLessThan(1.1);
    theme.set("--map-backing-opacity", "1");
    expect(worstOverMap(theme, pair, WORST_CASE)).toBeGreaterThan(20);
  });

  it("holds a two-tone mark only when one tone shows on each map colour and the two stand apart", () => {
    const tone = TONES.find((t) => t.main === "--map-focus")!;
    const theme = new Map([
      ["--map-focus", "#ffffff"],
      ["--map-halo", "#000000"],
    ]);
    expect(worstTone(theme, tone, WORST_CASE)).toBeGreaterThanOrEqual(20);
    theme.set("--map-halo", "#fafafa");
    expect(worstTone(theme, tone, WORST_CASE)).toBeLessThan(1.1);
  });

  it("finds the map's extremes from the picture's, then the lines and the sea laid over them", () => {
    const theme = new Map([
      ["--map-border", "#ffffff"],
      ["--map-border-opacity", "0.5"],
    ]);
    const picture: Extremes[] = [{ brightest: { r: 100, g: 100, b: 100, a: 1 }, darkest: { r: 0, g: 0, b: 0, a: 1 } }];
    // Only the border is given, so the others are read from the neutral sheets; the result still has the border's 50%
    // white over the brightest grey in it: 100 + (255 - 100) / 2, rounded.
    const result = mapExtremes(theme, picture);
    expect(result.brightest.r).toBeGreaterThanOrEqual(178);
    expect(extremesOf([WHITE, BLACK]).darkest).toEqual(BLACK);
  });
});
