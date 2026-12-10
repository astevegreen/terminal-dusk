// Guards the screen's one type scale, its tabular figures and its icons (#778; docs/design/screen-layout.md, under the
// piece-by-piece table). It sits in e2e/ because it reads files with Node, as furnitureTheme.test.ts does; Vitest runs
// it with the unit tests. The pages in a real browser are in e2e/typeScale.e2e.ts, the icon buttons in
// src/game/iconButtons.dom.test.tsx.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = new URL("../src/", import.meta.url);
const walk = (dir: URL): URL[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(new URL(`${entry.name}/`, dir)) : [new URL(entry.name, dir)],
  );
const isTest = (url: URL): boolean => /\.(?:test|e2e)\.tsx?$/.test(url.pathname);
const files = walk(SRC);
const stylesheets = files.filter((u) => u.pathname.endsWith(".css"));
const components = files.filter((u) => /\.tsx?$/.test(u.pathname) && !isTest(u));
const read = (url: URL): string => readFileSync(url, "utf8");
const withoutComments = (css: string): string => css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
const nameOf = (url: URL): string => join(...url.pathname.split("/").slice(-2));
const SCALE_SHEET = "typeScale.css";

/** Every `property: value` pair of the stylesheets, with the sheet it is in. */
const declarations = (property: RegExp): { sheet: string; name: string; value: string }[] =>
  stylesheets.flatMap((url) =>
    [...withoutComments(read(url)).matchAll(/(?<![\w-])(-{0,2}[a-z][\w-]*)\s*:\s*([^;}]+)/g)]
      .filter((m) => property.test(m[1]!))
      .map((m) => ({ sheet: nameOf(url), name: m[1]!, value: m[2]!.trim() })),
  );

describe("the type scale", () => {
  const scale = declarations(/^--type-/).filter((d) => d.sheet.endsWith(SCALE_SHEET));
  const all = [...new Set(scale.map((d) => d.name))];
  const steps = all.filter((name) => !name.startsWith("--type-map-"));
  const mapSteps = all.filter((name) => name.startsWith("--type-map-"));

  it("is one small set of settings, defined in one stylesheet: the text's steps and the map's pixel steps", () => {
    expect(steps.length).toBeGreaterThanOrEqual(5);
    expect(steps.length).toBeLessThanOrEqual(8);
    expect(mapSteps.length).toBeLessThanOrEqual(8);
    expect(declarations(/^--type-/).filter((d) => !d.sheet.endsWith(SCALE_SHEET))).toEqual([]);
  });

  it("is where every font size of the app's stylesheets comes from", () => {
    const sizes = declarations(/^font-size$/);
    expect(sizes.length).toBeGreaterThan(30);
    const loose = sizes.filter((d) => !/^var\(--[a-z][\w-]*\)$|^inherit$/.test(d.value));
    expect(loose).toEqual([]);
  });

  it("is the size a font shorthand gives, too: none names a size in px, em or rem", () => {
    const shorthands = declarations(/^font$/);
    expect(shorthands.length).toBeGreaterThan(10);
    expect(shorthands.filter((d) => /(?:^|\s)\.?\d[\d.]*(?:px|r?em|pt)\b/.test(d.value))).toEqual([]);
  });

  it("is also where every setting a font size reads is given its value", () => {
    const read = new Set(
      declarations(/^font-size$/).flatMap((d) => [...d.value.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]!)),
    );
    const own = [...read].filter((name) => !name.startsWith("--type-"));
    expect(own.length).toBeGreaterThan(5);
    // Read and parse the stylesheets once: doing it again for every name made this test take 20 times longer on a
    // busy machine and pass its 5-second limit (a CI run failed on it).
    const settings = declarations(/^--/);
    const loose = settings.filter((d) => own.includes(d.name) && !/^var\(--type-[\w-]+\)$/.test(d.value));
    expect(loose).toEqual([]);
    for (const name of own)
      expect(
        settings.some((d) => d.name === name),
        name,
      ).toBe(true);
  });

  it("gives the screens' roots tabular figures, so a number does not jump as it changes", () => {
    const sheet = withoutComments(read(new URL("game/typeScale.css", SRC)));
    expect(sheet).toMatch(/font-variant-numeric:\s*tabular-nums/);
    expect(sheet.replaceAll("tabular-nums", "")).not.toMatch(/font-variant-numeric:\s*[a-z]/);
  });
});

describe("the icons", () => {
  /** Arrows, symbols, dingbats, pictographs and the marks that make emoji. */
  const GLYPHS = /[‹›←-⇿⌀-⏿■-➿⤀-⯿\u{1F000}-\u{1FAFF}]|‍|︎|️/u;
  const ICON_FONTS =
    /material-icons|material symbols|font-?awesome|\bfa-[a-z]|glyphicon|icomoon|bootstrap-icons|@font-face/i;

  it("leave no emoji or icon-font glyph in the app's components or stylesheets", () => {
    expect(components.length).toBeGreaterThan(50);
    const found = [...components, ...stylesheets].flatMap((url) =>
      read(url)
        .split("\n")
        .flatMap((line, i) =>
          GLYPHS.test(line) || ICON_FONTS.test(line) ? [`${nameOf(url)}:${i + 1}: ${line.trim().slice(0, 80)}`] : [],
        ),
    );
    expect(found).toEqual([]);
  });
});
