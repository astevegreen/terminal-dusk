// The era themes' contrast (#783, part 2): every text meets 4.5:1 against its backing in each theme and each state,
// every non-text mark 3:1 against what is next to it, and a scan makes sure no colour the game uses skips the list
// (contrastList.ts). What lies over the map picture is part 3's.
import { describe, expect, it } from "vitest";
import { THEMES } from "../src/game/themes/eraTheme.ts";
import { chainOf, namesOf, neutral, OVER_THE_MAP, PAIRS, themeSettings, valueOf, worst } from "./contrastList.ts";
import { backingColours, declarations, gameStylesheets, parseColour, screenStylesheets } from "./cssReader.ts";

describe("the contrast list", () => {
  it("is long enough to cover the pieces, and names settings the game has", () => {
    expect(PAIRS.length).toBeGreaterThan(60);
    const names = new Set(PAIRS.flatMap(namesOf));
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
      for (const name of [...new Set(PAIRS.flatMap(namesOf))].filter((n) => !n.endsWith("-opacity"))) {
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
const listed = new Set(PAIRS.flatMap(namesOf).flatMap(chainOf));
/** A setting that only points at another one is covered by it, as long as no theme gives it a value of its own: a
 *  theme that does makes it a colour of its own, which must be in the list itself (the alias rule). */
const overridden = (name: string): boolean =>
  chainOf(name).length > 1 &&
  THEMES.some((theme) => {
    const own = themeSettings(theme).get(name);
    return own !== undefined && own !== neutral.get(name);
  });
const covered = (name: string): boolean =>
  listed.has(name) || (!overridden(name) && chainOf(name).some((n) => listed.has(n)));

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

  it("finds no colour used as a text, outline, mark or backing that the check cannot read (not a plain colour)", () => {
    const COLOURISH =
      /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(|color-mix\(|\btransparent\b|currentcolor/i;
    const unreadable = [...used().keys()].flatMap((name) =>
      THEMES.flatMap((theme) => {
        const value = valueOf(themeSettings(theme), name);
        if (/shadow|filter|-font$|-opacity$/.test(name)) return [];
        return COLOURISH.test(value) && !/gradient\(/.test(value) && parseColour(value) === null
          ? [`${theme} ${name}: ${value}`]
          : [];
      }),
    );
    expect(unreadable).toEqual([]);
  });

  it("covers a setting that only points at another one only while no theme gives it a value of its own", () => {
    // --strip-lio points at --side-lio-text; if a theme gave --strip-lio its own colour, the list would miss it.
    expect(chainOf("--strip-lio")).toEqual(["--strip-lio", "--side-lio-text"]);
    expect(covered("--strip-lio")).toBe(true);
    for (const theme of THEMES)
      for (const name of ["--strip-lio", "--strip-sae", "--strip-neutral"])
        expect(themeSettings(theme).has(name), `${theme} ${name}`).toBe(false);
  });

  it("names each setting left to part 3 once, used, and not in the list too", () => {
    const usedNames = new Set(used().keys());
    expect(
      OVER_THE_MAP.filter((n) => !usedNames.has(n) && !gameStylesheets().some((s) => s.css.includes(`var(${n})`))),
    ).toEqual([]);
    expect(OVER_THE_MAP.filter((n) => covered(n))).toEqual([]);
  });
});
