// What lies over the map picture, in each era's theme (#783, part 3), at both configured sizes (844x390 and 1280x800).
// 1. The picture's brightest and darkest colour are read on a canvas: the sea, then the picture with the theme's filter,
//    then each region tint and the closed tint in turn (never stacked), then the lines over them (overTheMap.ts). Every
//    text and mark over the map holds against both: text 4.5:1 and marks 3:1, with each see-through backing at its
//    least opacity, the bars included.
// 2. In the game screen as the app draws it in each era, every text over the map sits on a backing with an opacity
//    above 0 (or a text outline 2 px wide), and the region label's backing is the opacity the theme gives.
// SHOTS_DIR saves a screenshot of each era, whole and zoomed to a region, outside the test output.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { THEMES, type ThemeName } from "../src/game/themes/eraTheme.ts";
import { themeSettings, valueOf } from "./contrastList.ts";
import { tapMiddle } from "./mapTaps.ts";
import { mapExtremes, MAP_PAIRS, TONES, worstOverMap, worstTone, type Extremes } from "./overTheMap.ts";
import { change, openStripPage } from "./stripPage.ts";

const ERA = { terminal: "era-1", newsDesk: "era-2", dashboard: "era-3" } as const;
const PICTURE = "/src/game/map/world/blueMarble.webp";

/** The brightest and darkest colour of the picture in each state, read on a canvas in the browser. */
async function pictureStates(page: Page, theme: ThemeName): Promise<Extremes[]> {
  const settings = themeSettings(theme);
  const value = (name: string): string => valueOf(settings, name);
  const tints = [0, 1, 2, 3, 4, 5].map((n) => ({
    colour: value(`--map-tint-${n}`),
    opacity: Number(value("--map-tint-opacity")),
  }));
  tints.push({ colour: value("--map-tint-closed"), opacity: Number(value("--map-tint-closed-opacity")) });
  await page.goto("/");
  return page.evaluate(
    async ({ url, sea, filter, layers }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.filter = filter;
      ctx.drawImage(image, 0, 0);
      ctx.filter = "none";
      const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const linear = Array.from({ length: 256 }, (_, i) => {
        const s = i / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      const scan = (data: Uint8ClampedArray) => {
        let hi = -1;
        let lo = 2;
        let hiAt = 0;
        let loAt = 0;
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.2126 * linear[data[i]!]! + 0.7152 * linear[data[i + 1]!]! + 0.0722 * linear[data[i + 2]!]!;
          if (l > hi) [hi, hiAt] = [l, i];
          if (l < lo) [lo, loAt] = [l, i];
        }
        const at = (i: number) => ({ r: data[i]!, g: data[i + 1]!, b: data[i + 2]!, a: 1 });
        return { brightest: at(hiAt), darkest: at(loAt) };
      };
      const states = [scan(picture.data)];
      for (const { colour, opacity } of layers) {
        ctx.putImageData(picture, 0, 0);
        ctx.globalAlpha = opacity;
        ctx.fillStyle = colour;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
        states.push(scan(ctx.getImageData(0, 0, canvas.width, canvas.height).data));
      }
      return states;
    },
    { url: PICTURE, sea: value("--map-sea"), filter: value("--map-picture-filter"), layers: tints },
  );
}

test("over the map picture's brightest and darkest colour, every text holds 4.5:1 and every mark 3:1, in each era", async ({
  page,
}, testInfo) => {
  for (const theme of THEMES) {
    const settings = themeSettings(theme);
    const extremes = mapExtremes(settings, await pictureStates(page, theme));
    const hex = (c: { r: number; g: number; b: number }): string =>
      `#${[c.r, c.g, c.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
    testInfo.annotations.push({
      type: theme,
      description: `brightest ${hex(extremes.brightest)}, darkest ${hex(extremes.darkest)}`,
    });
    // The picture is not flat: the brightest and the darkest must differ, or nothing was read.
    expect(hex(extremes.brightest), theme).not.toBe(hex(extremes.darkest));
    const failed = [
      ...MAP_PAIRS.map((p) => ({
        label: `${p.use}: ${p.fg} on ${p.on.join(" over ")}`,
        got: worstOverMap(settings, p, extremes),
        need: p.kind === "text" ? 4.5 : 3,
      })),
      ...TONES.map((t) => ({
        label: `${t.use}: ${t.main} beside ${t.beside.join(" over ")}`,
        got: worstTone(settings, t, extremes),
        need: 3,
      })),
    ]
      .filter(({ got, need }) => got < need)
      .map(
        ({ label, got, need }) =>
          `${theme} (${hex(extremes.brightest)} / ${hex(extremes.darkest)}) ${label} is ${got.toFixed(2)}:1, needs ${need}`,
      );
    expect(failed).toEqual([]);
  }
});

/** What the DOM test reads of an element: whether the map shows through it, and the text outline it has. */
type Backed = { selector: string; count: number; unbacked: number; leastAlpha: number };

const OVER_THE_MAP_TEXT = [
  ".dm-label-name",
  ".dm-label-closed",
  ".dm-chip-side",
  ".dm-credit",
  ".dm-plaque",
  ".dm-badge",
  ".dm-home",
  ".dm-header",
  ".dm-details-box",
];

const backing = (page: Page): Promise<Backed[]> =>
  page.evaluate((selectors) => {
    const alphaOf = (css: string): number => {
      const slash = /\/\s*([\d.]+)\s*\)/.exec(css);
      if (css.startsWith("color(") || css.startsWith("color-mix(")) return slash ? Number(slash[1]) : 1;
      const numbers = css.match(/[\d.]+/g) ?? [];
      if (/^rgba?\(/.test(css) && numbers.length === 4) return Number(numbers[3]);
      return slash ? Number(slash[1]) : 1;
    };
    return selectors.map((selector) => {
      const shown = [...document.querySelectorAll(selector)].filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
      });
      const alphas = shown.map((el) => {
        const style = getComputedStyle(el);
        const outline = Number.parseFloat(style.getPropertyValue("-webkit-text-stroke-width")) >= 2;
        if (outline || style.backgroundImage !== "none") return 1;
        return alphaOf(style.backgroundColor);
      });
      return {
        selector,
        count: shown.length,
        unbacked: alphas.filter((a) => Number.isNaN(a) || a <= 0).length,
        leastAlpha: alphas.length === 0 ? 1 : Math.min(...alphas),
      };
    });
  }, OVER_THE_MAP_TEXT);

for (const theme of THEMES)
  test(`in the ${theme} theme every text over the map has a backing or a text outline, and the label's backing is the theme's`, async ({
    page,
  }, testInfo) => {
    await openStripPage(page);
    await change(page, { era: ERA[theme] });
    const game = page.locator(".game");
    await expect(game).toHaveAttribute("data-theme", theme);
    await expect(page.locator(".dm-label-name").first()).toBeVisible();
    const seen = await backing(page);
    const byName = (s: string): Backed => seen.find((b) => b.selector === s)!;
    for (const selector of [".dm-label-name", ".dm-chip-side", ".dm-credit", ".dm-home"])
      expect(byName(selector).count, `${theme} ${selector} on the screen`).toBeGreaterThan(0);
    expect(byName(".dm-plaque").count + byName(".dm-badge").count, `${theme} markers on the screen`).toBeGreaterThan(0);
    expect(seen.filter((b) => b.unbacked > 0).map((b) => `${b.selector}: ${b.unbacked} of ${b.count}`)).toEqual([]);
    // The label's backing is at least the theme's least opacity.
    const opacity = Number(valueOf(themeSettings(theme), "--map-backing-opacity"));
    expect(byName(".dm-label-name").leastAlpha).toBeGreaterThanOrEqual(opacity - 0.01);
    expect(byName(".dm-credit").leastAlpha).toBeGreaterThanOrEqual(opacity - 0.01);

    const shots = process.env.SHOTS_DIR;
    const width = page.viewportSize()!.width;
    if (shots) await page.screenshot({ path: `${shots}/${theme}-${width}-whole.png` });
    // Zoomed to a region: the region header (a see-through bar) shows over the map.
    await tapMiddle(page, page.locator(".dm-region").first());
    await expect(page.locator(".dm-header")).toBeVisible();
    const zoomed = await backing(page);
    expect(zoomed.filter((b) => b.unbacked > 0).map((b) => `${b.selector}: ${b.unbacked} of ${b.count}`)).toEqual([]);
    expect(zoomed.find((b) => b.selector === ".dm-header")!.count).toBeGreaterThan(0);
    if (shots) await page.screenshot({ path: `${shots}/${theme}-${width}-zoomed.png` });
    await testInfo.attach(`${theme} ${width}`, { body: await page.screenshot(), contentType: "image/png" });
  });
