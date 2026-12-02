// The era themes' contrast (#783, part 2): every text meets 4.5:1 against its backing in each theme and each state,
// every non-text mark 3:1 against what is next to it, and a scan makes sure no colour the game uses skips the list
// (contrastList.ts). What lies over the map picture is part 3's.
import { describe, expect, it } from "vitest";
import { THEMES } from "../src/game/themes/eraTheme.ts";
import { chainOf, neutral, OVER_THE_MAP, PAIRS, themeSettings, valueOf, worst } from "./contrastList.ts";
import { backingColours, declarations, gameStylesheets, parseColour, screenStylesheets } from "./cssReader.ts";

describe("the contrast list", () => {
  it("is long enough to cover the pieces, and names settings the game has", () => {
    expect(PAIRS.length).toBeGreaterThan(60);
    const names = new Set(PAIRS.flatMap((p) => [p.fg, ...p.on]));
    expect([...names].filter((n) => !neutral.has(n))).toEqual([]);
  });

  for (const theme of THEMES)
    it(`holds in the ${theme} theme: text 4.5:1, marks 3:1`, () => {
      const settings = themeSettings(theme);
      const failed = PAIRS.map((p) => ({ p, got: worst(settings, p) }))
        .filter(({ p, got }) => got < (p.kind === "text" ? 4.5 : 3))
        .map(({ p, got }) => `${p.use}: ${p.fg} on ${p.on.join(" over ")} is ${got.toFixed(2)}:1 (${p.kind})`);
      expect(failed).toEqual([]);
    });

  it("lets each theme's colours be read (a colour, or a gradient over a base)", () => {
    const under = { r: 0, g: 0, b: 0, a: 1 };
    for (const theme of THEMES) {
      const settings = themeSettings(theme);
      for (const name of new Set(PAIRS.flatMap((p) => [p.fg, ...p.on]))) {
        const value = valueOf(settings, name);
        const readable = /gradient\(/.test(value) ? backingColours(value, under).length > 0 : parseColour(value);
        expect(readable, `${theme} ${name}: ${value}`).toBeTruthy();
      }
    }
  });
});

/** Properties whose colour is a text, an outline, a non-text mark or a backing. */
const COLOUR_PROPS = new Set(["color", "background", "background-color", "background-image", "outline", "fill"]);
const isColourProp = (prop: string): boolean =>
  COLOUR_PROPS.has(prop) ||
  prop.startsWith("border") ||
  prop.startsWith("outline") ||
  [
    "stroke",
    "box-shadow",
    "filter",
    "text-shadow",
    "-webkit-text-stroke-color",
    "text-decoration-color",
    "caret-color",
    "accent-color",
  ].includes(prop);

/** Each setting a game stylesheet uses in such a property, and the stylesheet. */
const used = (): Map<string, string> => {
  const found = new Map<string, string>();
  for (const { name, css } of [...gameStylesheets(), ...screenStylesheets()].filter(
    (s) => !s.name.startsWith("game/themes/"),
  ))
    for (const d of declarations(css))
      if (!d.prop.startsWith("--") && isColourProp(d.prop))
        for (const m of d.value.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) found.set(m[1]!, name);
  return found;
};
const isColour = (name: string): boolean =>
  THEMES.every((theme) => {
    const value = valueOf(themeSettings(theme), name);
    return /gradient\(/.test(value) || parseColour(value) !== null;
  });
const listed = new Set(PAIRS.flatMap((p) => [p.fg, ...p.on]).flatMap(chainOf));
const covered = (name: string): boolean => chainOf(name).some((n) => listed.has(n));

describe("the scan: no colour skips the list", () => {
  it("sees the colour settings the rules use (so an empty scan cannot pass)", () => {
    const names = [...used().keys()].filter(isColour);
    expect(names.length).toBeGreaterThan(40);
    expect(names).toContain("--game-edge");
    expect(names).toContain("--map-lio");
  });

  it("finds every colour setting a rule uses as a text, outline, mark or backing in the list or in part 3's", () => {
    const missing = [...used().keys()]
      .filter((name) => isColour(name) && !covered(name) && !OVER_THE_MAP.includes(name))
      .sort((a, b) => a.localeCompare(b));
    expect(missing).toEqual([]);
  });

  it("names each setting left to part 3 once, used, and not in the list too", () => {
    const usedNames = new Set(used().keys());
    expect(
      OVER_THE_MAP.filter((n) => !usedNames.has(n) && !gameStylesheets().some((s) => s.css.includes(`var(${n})`))),
    ).toEqual([]);
    expect(OVER_THE_MAP.filter((n) => covered(n))).toEqual([]);
  });
});
