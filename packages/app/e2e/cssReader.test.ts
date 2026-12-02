// The stylesheet reader the era-theme checks use (#783, part 1): colours as #rrggbb, rgb() and rgba() with an alpha,
// gradients laid over the colour under them, the setting names a sheet gives, and the list of sheets the game uses.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  backingColours,
  declarations,
  gameStylesheets,
  isLook,
  parseColour,
  settingsOf,
  srcPath,
} from "./cssReader.ts";

describe("parseColour", () => {
  it("reads #rrggbb, #rgb and #rrggbbaa", () => {
    expect(parseColour("#1f5fae")).toEqual({ r: 31, g: 95, b: 174, a: 1 });
    expect(parseColour("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColour("#00000080")?.a).toBeCloseTo(0.5, 2);
  });

  it("reads rgb() and rgba() with commas or spaces, and an alpha as a number, a slash or a percentage", () => {
    expect(parseColour("rgba(240, 255, 90, 0.45)")).toEqual({ r: 240, g: 255, b: 90, a: 0.45 });
    expect(parseColour("rgb(90 255 120 / 0.05)")).toEqual({ r: 90, g: 255, b: 120, a: 0.05 });
    expect(parseColour("rgb(0 0 0 / 50%)")).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColour("rgb(1, 2, 3)")).toEqual({ r: 1, g: 2, b: 3, a: 1 });
  });

  it("returns null for what is not one colour", () => {
    expect(parseColour("0 2px 10px rgb(0 0 0 / 0.35)")).toBeNull();
    expect(parseColour("var(--game-fg)")).toBeNull();
  });
});

describe("backingColours", () => {
  const black = { r: 0, g: 0, b: 0, a: 1 };

  it("lays a see-through colour over the colour under it", () => {
    expect(backingColours("rgb(255 255 255 / 0.5)", black)).toEqual([{ r: 128, g: 128, b: 128, a: 1 }]);
  });

  it("gives the base laid over what is under it, and each gradient colour laid over that base", () => {
    const found = backingColours(
      "linear-gradient(rgb(255 255 255 / 0.2), rgb(255 255 255 / 0) 60%), rgb(20 56 140 / 0.95)",
      black,
    );
    expect(found).toHaveLength(3);
    // The base over black, then the gradient's two colours over the base: white at 0.2, and white at 0.
    expect(found).toContainEqual({ r: 19, g: 53, b: 133, a: 1 });
    expect(found).toContainEqual({ r: 66, g: 93, b: 157, a: 1 });
  });

  it("reads a repeating gradient with its base on one line", () => {
    const found = backingColours(
      "repeating-linear-gradient(rgb(90 255 120 / 0.05) 0 1px, rgb(0 0 0 / 0) 1px 3px), rgb(3 12 4 / 0.84)",
      black,
    );
    expect(found).toHaveLength(3);
  });
});

describe("settingsOf and isLook", () => {
  it("reads settings over several lines, and counts a backing opacity as a look setting", () => {
    const set = settingsOf(
      "/* c */ .game { --a: #fff; --b:\n  linear-gradient(red, blue),\n  rgb(0 0 0 / 0.5);\n --x-opacity: 0.4; --w: 10px; }",
    );
    expect([...set.keys()]).toEqual(["--a", "--b", "--x-opacity", "--w"]);
    expect(isLook("--x-opacity", "0.4")).toBe(true);
    expect(isLook("--w", "10px")).toBe(false);
    expect(isLook("--a", "#fff")).toBe(true);
  });
});

describe("declarations", () => {
  it("names the selector and at-rule of each declaration and skips keyframes", () => {
    const list = declarations(
      "@media (min-width: 1px) { .a:hover { color: red; } } @keyframes k { 50% { opacity: 0; } } .b { margin: 0 }",
    );
    expect(list).toEqual([
      { selector: ".a:hover", at: "@media (min-width: 1px)", prop: "color", value: "red" },
      { selector: ".b", at: "", prop: "margin", value: "0" },
    ]);
  });
});

describe("gameStylesheets", () => {
  const names = gameStylesheets().map((s) => s.name);

  it("lists every stylesheet the game uses, not only the four the themes check read before", () => {
    for (const wanted of [
      "game/map/mapTheme.css",
      "game/map/drawnMap.css",
      "game/map/markers.css",
      "game/statusStrip.css",
      "game/thinBanner.css",
      "game/decisionCard.css",
      "game/themes/terminal.css",
      "game/themes/newsDesk.css",
      "game/themes/dashboard.css",
      "replay/replayScreen.css",
    ])
      expect(names).toContain(wanted);
  });

  it("holds every stylesheet in the game's and the replay's folders, so a new one cannot skip the checks", () => {
    const onDisk = ["game", "replay"].flatMap((dir) =>
      (readdirSync(srcPath(dir), { recursive: true }) as string[])
        .filter((f) => f.endsWith(".css"))
        .map((f) => `${dir}/${f.replaceAll("\\", "/")}`),
    );
    expect([...names].sort()).toEqual(onDisk.sort());
    for (const name of names) expect(readFileSync(srcPath(name), "utf8").length, name).toBeGreaterThan(0);
  });
});
