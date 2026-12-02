// No stylesheet the game uses hard-codes a colour, a border colour, a backing or an opacity (#783, part 1): each is a
// setting (a CSS variable) that every era theme gives its own value, so a theme can restyle it and a test can check
// it. A setting's own definition may hold a colour; a rule may only use the setting. No text is dimmed by an
// element's opacity either: a disabled text's dimming is a colour setting, so its contrast can be checked.
import { describe, expect, it } from "vitest";
import { gameStylesheets, hardCoded, screenStylesheets } from "./cssReader.ts";

/** Elements allowed to fade by opacity: none. The four that did (a country you may not pick on the List and on the
 *  map, a side chip with nothing in its region, the unlit emblem) have dimmed colours in the contrast list since part 3
 *  of #783, and `filter: opacity()` counts as an opacity too. */
const DIMMED_BY_SETTING: string[] = [];

describe("hardCoded (the scan itself)", () => {
  it("finds a colour, a literal opacity, a colour in a fallback and a dimming element, but not a setting's definition", () => {
    const css = `
      .a { --ok: #fff; --ok2: rgb(0 0 0 / 0.5); color: #fff; }
      .b { background: var(--x, #222); border-color: rgb(1 2 3 / 0.5); outline: 1px solid red; }
      .c { opacity: 0.5; fill-opacity: 0.2; }
      .d { opacity: var(--dim); }
      .e { color: var(--fg); background: transparent; border-color: currentcolor; white-space: nowrap; }
      .f { filter: opacity(0.4); }
      .g { filter: saturate(0.4); }
      @keyframes k { 50% { opacity: 0; } }`;
    const found = hardCoded(css, []).map((f) => `${f.selector} ${f.prop}`);
    expect(found).toEqual([
      ".a color",
      ".b background",
      ".b border-color",
      ".b outline",
      ".c opacity",
      ".c fill-opacity",
      ".d opacity",
      ".f filter",
    ]);
  });

  it("lets a named element dim by a setting", () => {
    expect(hardCoded(".d { opacity: var(--dim); }", [".d"])).toEqual([]);
  });
});

describe("the game's stylesheets", () => {
  for (const { name, css } of gameStylesheets())
    it(`${name} hard-codes no colour, backing or opacity, and dims no text by opacity`, () => {
      expect(hardCoded(css, DIMMED_BY_SETTING).map((f) => `${f.selector} { ${f.prop}: ${f.value} }`)).toEqual([]);
    });

  it("name each element allowed to dim, and no stale one", () => {
    const dimming = gameStylesheets().flatMap(({ css }) =>
      hardCoded(css, []).filter((f) => f.prop === "opacity" && f.value.startsWith("var(")),
    );
    expect(dimming.map((f) => f.selector).sort()).toEqual([...DIMMED_BY_SETTING].sort());
  });
});

describe("the screens' stylesheets (#784)", () => {
  it("are read in full: the shared screen look, the home menu and the tutorial's coach", () => {
    expect(screenStylesheets().map((sheet) => sheet.name)).toEqual([
      "home/home.css",
      "screen/screen.css",
      "tutorial/tutorial.css",
    ]);
  });
  for (const { name, css } of screenStylesheets())
    it(`${name} hard-codes no colour, backing or opacity, and dims no text by opacity`, () => {
      expect(hardCoded(css, []).map((f) => `${f.selector} { ${f.prop}: ${f.value} }`)).toEqual([]);
    });
});
