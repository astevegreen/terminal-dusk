// A quieter map (#880) and region names that are map lettering (#881; docs/design/art-direction.md, "Regions on the
// map"; docs/design/screen-layout.md, 3 Dec notes 5 and 6). The look is settings (mapTheme.css and each era's theme), so
// these guards read the stylesheets from disk, as mapTheme.test.ts does: Vitest hands a test an empty file for an
// imported stylesheet. The browser's half (a screenshot at both sizes, deep zoom, no shared box) is quieterMap.e2e.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEMES } from "../src/game/themes/eraTheme.ts";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { TONES } from "../src/game/map/artLayer.tsx";
import { themeSettings, valueOf } from "./contrastList.ts";

const read = (name: string): string => readFileSync(new URL(name, import.meta.url), "utf8");
const labels = read("../src/game/map/regionLabels.css");
const drawn = read("../src/game/map/drawnMap.css");
const homes = read("../src/game/map/homeBoxes.css");

const withoutComments = (css: string): string => css.replaceAll(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const found = new RegExp(
    `(?:^|})\\s*${selector.replaceAll(/[\\^$.*+?()[\]{}|]/g, "\\$&")}\\s*\\{([^}]*)\\}`,
    "m",
  ).exec(withoutComments(css));
  if (found === null) throw new Error(`no rule for ${selector}`);
  return found[1]!;
}

/** Hue in degrees and HSL saturation of a #rrggbb colour. */
function hueSat(hex: string): { hue: number; sat: number } {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const light = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * light - 1));
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
  }
  return { hue: (hue * 60 + 360) % 360, sat };
}
const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe("the region tones (#880)", () => {
  const tint = (theme: (typeof THEMES)[number], n: number): string => valueOf(themeSettings(theme), `--map-tint-${n}`);

  it("are six, one for each region of the six-region map, so no two touching regions share one", () => {
    expect(TONES).toBe(6);
    expect(sixRegionMapConfig().setup.map!.regions).toHaveLength(TONES);
    for (const theme of THEMES)
      expect(new Set([0, 1, 2, 3, 4, 5].map((n) => tint(theme, n).toLowerCase())).size, theme).toBe(6);
  });

  it("never read as LIO blue or SAE red: a hue near a side's is only allowed pale and grey-leaning", () => {
    for (const theme of THEMES) {
      const settings = themeSettings(theme);
      const sides = ["--side-lio-text", "--side-sae-text"].map((n) => hueSat(valueOf(settings, n)).hue);
      for (let n = 0; n < TONES; n++) {
        const { hue, sat } = hueSat(tint(theme, n));
        for (const side of sides) expect(apart(hue, side) >= 20 || sat <= 0.45, `${theme} tone ${n}`).toBe(true);
      }
    }
  });

  it("each have a lettering colour of their own for the region's name, in every theme", () => {
    for (const theme of THEMES)
      for (let n = 0; n < TONES; n++)
        expect(valueOf(themeSettings(theme), `--map-region-name-${n}`), `${theme} ${n}`).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("a region's tint is a soft wash, not a solid colour (#880)", () => {
  // The tint's opacity setting is 1: the softness is the filter's alone, so reverting it paints every region solid.
  const art = read("../src/game/map/artLayer.tsx");

  it("runs through the #dm-wash-edge filter, which keeps the fill at a quarter and the edge band strong", () => {
    expect(rule(drawn, ".dm-tint")).toContain('filter: url("#dm-wash-edge")');
    expect(art).toContain('id="dm-wash-edge"');
    const wash =
      /<feComponentTransfer in="SourceGraphic" result="wash">\s*<feFuncA type="linear" slope="([\d.]+)"/.exec(art);
    expect(wash, "the wash's alpha slope").not.toBeNull();
    expect(Number(wash![1])).toBeLessThanOrEqual(0.3);
    const edge = /<feComponentTransfer in="ring" result="edge">\s*<feFuncA type="linear" slope="([\d.]+)"/.exec(art);
    expect(Number(edge![1])).toBeGreaterThan(1);
  });
});

describe("a closed region's name in the header (#881)", () => {
  it("takes the closed colour, after the tone rules so it wins over them", () => {
    const header = read("../src/game/map/regionHeader.css");
    expect(rule(header, '.dm-head-region[data-closed="true"] > strong')).toContain(
      "color: var(--map-region-name-closed)",
    );
    expect(header.indexOf('.dm-head-region[data-closed="true"]')).toBeGreaterThan(
      header.indexOf('.dm-head-region[data-tone="5"]'),
    );
  });
});

describe("the quiet lines (#880)", () => {
  it("draw borders as hairlines, faint, in screen px at every zoom", () => {
    for (const theme of THEMES) {
      const settings = themeSettings(theme);
      expect(Number(valueOf(settings, "--map-border-opacity")), theme).toBeLessThanOrEqual(0.3);
      expect(Number(valueOf(settings, "--map-link-opacity")), theme).toBeLessThanOrEqual(0.4);
      expect(Number(valueOf(settings, "--map-link-lit-opacity")), theme).toBeGreaterThan(
        Number(valueOf(settings, "--map-link-opacity")),
      );
    }
    expect(rule(drawn, ".dm-borders")).toMatch(
      /stroke-width:\s*calc\(var\(--map-border-width\) \* 1px \/ var\(--dm-scale/,
    );
    expect(rule(drawn, ".dm-link")).toMatch(/var\(--dm-scale/);
    expect(rule(drawn, ".dm-leader")).toMatch(/var\(--dm-scale/);
  });

  it("brighten a neighbour line only when it is lit or pointed at", () => {
    expect(rule(drawn, ".dm-link[data-lit],\n.dm-link[data-point]")).toContain("--map-link-lit");
    expect(rule(drawn, ".dm-link")).not.toContain("--map-link-lit");
  });

  it("draw a home box's links as thin dashes in the side's colour, and the box as a thin frame", () => {
    expect(rule(drawn, ".dm-home-link")).toContain("stroke-dasharray");
    expect(rule(drawn, '.dm-home-link[data-home="lio"]')).toContain("--side-lio-text");
    expect(rule(homes, ".dm-home")).toMatch(/border:\s*1px solid var\(--dm-home-edge\)/);
    expect(rule(homes, ".dm-home-tag")).toContain("uppercase");
  });

  it("draw no region rectangle over a picture: the rule that stroked it is gone", () => {
    expect(withoutComments(drawn)).not.toMatch(/data-art="true"\] \.dm-area/);
    expect(withoutComments(drawn)).not.toContain("area-edge-on-picture");
  });
});

describe("a region's name on the map is lettering, not a plaque (#881)", () => {
  it("has wide-spaced capitals in the region's tone, with no box, fill, border or halo ring", () => {
    const name = rule(labels, ".dm-label-name");
    expect(name).toContain("text-transform: uppercase");
    expect(name).toContain("letter-spacing: var(--map-region-name-spacing)");
    expect(name).toContain("color: var(--map-region-name-0)");
    expect(name).not.toMatch(/background|border|box-shadow|padding/);
    expect(withoutComments(labels)).not.toMatch(/\.dm-label-name,\s*\.dm-label-closed\s*\{/);
  });

  it("is larger than a country's name, and each side's standing is a slim line with no chip", () => {
    /** The px of the `--type-map-N` step that a setting of mapTheme.css names. */
    const sizeOf = (setting: string, after = ""): number => {
      const whole = read("../src/game/map/mapTheme.css");
      const theme = whole.slice(whole.indexOf(after));
      const step = theme
        .slice(theme.indexOf(`${setting}:`))
        .split(";")[0]!
        .split("var(")[1]!
        .split(")")[0]!;
      const scale = read("../src/game/typeScale.css");
      return Number.parseFloat(scale.slice(scale.indexOf(`${step}:`) + step.length + 1));
    };
    expect(sizeOf("--map-region-name-size")).toBeGreaterThan(sizeOf("--map-plaque-name-size"));
    // On a large screen too (the 1200 px block), and larger than the standing line under it, which is its own step.
    const large = "@media (min-width: 1200px)";
    expect(sizeOf("--map-region-name-size", large)).toBeGreaterThan(sizeOf("--map-plaque-name-size", large));
    expect(sizeOf("--map-region-name-size", large)).toBeGreaterThan(sizeOf("--map-chip-font-size", large));
    expect(sizeOf("--map-region-name-size")).toBeGreaterThan(sizeOf("--map-chip-font-size"));
    const chip = rule(labels, ".dm-chip-side");
    expect(chip).not.toMatch(/background|border|padding/);
  });
});
