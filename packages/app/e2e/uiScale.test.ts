// The one scale of the big screens (#879): every length in the game's stylesheets is calc(N * var(--ui-px)), so a big
// screen is the 1280x800 screen, only larger. A raw px length would not grow with it; this test names any that is left.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const GAME = fileURLToPath(new URL("../src/game", import.meta.url));
/** The replay screen styles pieces inside .game (its controls beside the hand strip), so it scales too. */
const REPLAY = fileURLToPath(new URL("../src/replay", import.meta.url));
/** The home menu and the tutorial's coach read --type-* too, so their lengths grow with the same scale. */
const HOME = fileURLToPath(new URL("../src/home", import.meta.url));
const TUTORIAL = fileURLToPath(new URL("../src/tutorial", import.meta.url));

function sheets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sheets(full);
    return full.endsWith(".css") && !full.endsWith("typeScale.css") ? [full] : [];
  });
}

/**
 * Comments, media conditions, registered-property blocks, the map's tap size (always at least 44 px) and the home
 * boxes' glow and halo are not lengths to scale. The drawing itself (drawnMap.css from .dm-world on) is in layout units
 * and zooms with the map, which fits the bigger screen already, so scaling it as well would count the growth twice.
 */
const NOT_LENGTHS = [
  /\/\*[\s\S]*?\*\//g,
  /@(?:media|container)[^{]*\{/g,
  /@property[^{]*\{[^}]*\}/g,
  /--map-(?:tap|home-glow-ring|halo-width):[^;]*;/g,
];
const withoutNonLengths = (css: string): string => NOT_LENGTHS.reduce((text, re) => text.replace(re, ""), css);
/** drawnMap.css up to the drawing: the map area and its tools are furniture, the rest zooms with the map. */
const furniturePart = (file: string, css: string): string =>
  path.basename(file) === "drawnMap.css" ? css.slice(0, css.indexOf(".dm-world {")) : css;

describe("the screen's one scale", () => {
  it("is used by every length of the game's, replay's, home menu's and tutorial's stylesheets, 1 px lines aside", () => {
    const raw: string[] = [];
    for (const file of [...sheets(GAME), ...sheets(REPLAY), ...sheets(HOME), ...sheets(TUTORIAL)]) {
      const css = withoutNonLengths(furniturePart(file, readFileSync(file, "utf8")));
      for (const m of css.matchAll(/(?<![\w.#*-])-?\d+(?:\.\d+)?px\b/g)) {
        if (m[0] !== "0px" && m[0] !== "1px" && m[0] !== "-1px") raw.push(`${path.basename(file)}: ${m[0]}`);
      }
    }
    expect(raw).toEqual([]);
  });

  it("is registered as a length, so the map's plaque size is read as plain px", () => {
    const type = readFileSync(path.join(GAME, "typeScale.css"), "utf8");
    expect(type).toMatch(/@property --ui-px \{[^}]*syntax: "<length>"/);
    const theme = readFileSync(path.join(GAME, "map/mapTheme.css"), "utf8");
    expect(theme).toMatch(/@property --map-plaque-w \{[^}]*syntax: "<length>"/);
    expect(theme).toMatch(/@property --map-plaque-h \{[^}]*syntax: "<length>"/);
  });

  it("is registered for every size the map's tap code reads, the badge's too (#879)", () => {
    const control = readFileSync(path.join(GAME, "map/mapControl.ts"), "utf8");
    const read = [...control.matchAll(/cssPx\(\w+, "(--[\w-]+)"\)/g)].map((m) => m[1]!);
    expect(read).toEqual(
      expect.arrayContaining(["--map-plaque-w", "--map-plaque-h", "--map-badge-w", "--map-badge-h"]),
    );
    const theme = readFileSync(path.join(GAME, "map/mapTheme.css"), "utf8");
    const unregistered = read.filter((name) => !new RegExp(`@property ${name} \\{[^}]*syntax: "<length>"`).test(theme));
    expect(unregistered).toEqual([]);
  });

  it("is 1 on a phone and at 1280x800, and at most 3", () => {
    const type = readFileSync(path.join(GAME, "typeScale.css"), "utf8");
    expect(type).toContain("--ui-px: 1px;");
    expect(type).toContain("--ui-px: clamp(1px, min(0.078125vw, 0.125vh), 3px);");
  });
});
