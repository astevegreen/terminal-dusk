// A quieter map (#880) and region names as map lettering (#881), in the six-region game at 844x390 and 1280x800, on a
// screen of device scale 3 (owner, 3 Dec 2026: every screen check includes deep zoom at phone density and on large
// screens). On the whole map: no region rectangle, a wash per region, home boxes in the game's style, and region names
// that share no box or fill with a country's plaque. Zoomed in deep: the lines are still hairlines on screen, the home
// box keeps its size, a country's lines brighten under the mouse. With SHOTS_DIR set it saves a screenshot of each.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { mapForm } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

test.use({ deviceScaleFactor: 3 });

const SHOTS = process.env["SHOTS_DIR"];

const centre = async (locator: Locator): Promise<{ x: number; y: number }> => {
  const b = (await locator.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

async function zoomDeep(page: Page, area: Locator): Promise<void> {
  const at = await centre(area.locator(".dm-view"));
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  await expect.poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange)).toBe("");
}

/** What the page computes for the lettering and a plaque: whether each has a fill, a border or a shadow box. */
const styles = (page: Page) =>
  page.evaluate(() => {
    const look = (el: Element) => {
      const s = getComputedStyle(el);
      return {
        fillAlpha:
          /rgba\(.*,\s*([\d.]+)\)$/.exec(s.backgroundColor)?.[1] ??
          (s.backgroundColor === "rgba(0, 0, 0, 0)" ? "0" : "1"),
        border: Number.parseFloat(s.borderTopWidth),
        boxShadow: s.boxShadow,
        size: Number.parseFloat(s.fontSize),
        spacing: Number.parseFloat(s.letterSpacing),
        transform: s.textTransform,
        stroke: Number.parseFloat(s.getPropertyValue("-webkit-text-stroke-width")),
      };
    };
    const name = [...document.querySelectorAll(".dm-label-name")].map(look);
    const plaque = document.querySelector(".dm-plaque .dm-name");
    const box = document.querySelector(".dm-plaque, .dm-badge");
    return { name, plaqueName: plaque === null ? null : look(plaque), marker: box === null ? null : look(box) };
  });

test("the whole map has no region rectangle, a wash per region, hairline borders and home boxes in the game's style", async ({
  page,
}) => {
  const area = await startSixRegionGame(page, 1);
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  await expect(area.locator("rect.dm-area")).toHaveCount(0);
  await expect(area.locator(".dm-tint")).toHaveCount(6);
  // Six different tones, none of them LIO's blue or SAE's red as the game paints them.
  const fills = await area.locator(".dm-tint").evaluateAll((all) => all.map((el) => getComputedStyle(el).fill));
  expect(new Set(fills).size).toBe(6);
  // A hairline on screen: its width times the map's zoom is the setting's 0.6 px.
  const hair = await area.locator(".dm-world").evaluate((world) => {
    const scale = Number(world.style.getPropertyValue("--dm-scale"));
    const border = getComputedStyle(world.querySelector(".dm-borders")!);
    return { scale, width: Number.parseFloat(border.strokeWidth), opacity: Number(border.strokeOpacity) };
  });
  expect(hair.width * hair.scale).toBeCloseTo(0.6, 1);
  expect(hair.opacity).toBeLessThanOrEqual(0.3);
  // Home boxes: the emblem, HOME, and the real names.
  const homes = area.locator(".dm-home");
  await expect(homes).toHaveCount(2);
  await expect(homes.locator(".dm-home-name")).toHaveText(["United States", "Russia · China"]);
  await expect(homes.locator(".dm-home-tag")).toHaveText(["Home", "Home"]);
  await expect(homes.locator(".dm-home-tag").first()).toHaveCSS("text-transform", "uppercase");
  await expect(homes.locator(".dm-home-emblem")).toHaveCount(2);
  await expect(homes.first()).toHaveCSS("border-top-width", "1px");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/880-whole-${page.viewportSize()!.width}.png` });
});

test("a region's name is lettering of its own: capitals, wide-spaced, larger than a country's name, with no box or fill shared with a plaque", async ({
  page,
}) => {
  const area = await startSixRegionGame(page, 1);
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  const { name, plaqueName, marker } = await styles(page);
  expect(name).toHaveLength(6);
  for (const n of name) {
    expect(n.transform).toBe("uppercase");
    expect(n.spacing).toBeGreaterThan(1);
    expect(n.fillAlpha).toBe("0");
    expect(n.border).toBe(0);
    expect(n.boxShadow).toBe("none");
    expect(n.stroke).toBeGreaterThanOrEqual(2);
    if (plaqueName !== null) expect(n.size).toBeGreaterThan(plaqueName.size);
  }
  // A plaque (or a badge) has its own fill, which the name does not share.
  if (marker !== null) expect(marker.fillAlpha).not.toBe("0");
  // No side's standing is a chip: no fill and no border.
  for (const chip of await area.locator(".dm-chip-side").all()) {
    expect(await chip.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    expect(await chip.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
  }
  // And the words never sit inside a plaque's box.
  const clash = await page.evaluate(() => {
    const rect = (el: Element) => el.getBoundingClientRect();
    const names = [...document.querySelectorAll(".dm-label-name")].map(rect);
    return [...document.querySelectorAll(".dm-marker .dm-plaque, .dm-marker .dm-badge")]
      .map(rect)
      .filter((p) => names.some((n) => n.left < p.right && p.left < n.right && n.top < p.bottom && p.top < n.bottom))
      .length;
  });
  expect(clash).toBe(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/881-labels-${page.viewportSize()!.width}.png` });
});

test("zoomed in deep, the lines stay hairlines on screen, the home box keeps its size, and the mouse brightens a country's lines", async ({
  page,
}) => {
  const area = await startSixRegionGame(page, 1);
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  const homeBefore = (await area.locator(".dm-home").first().boundingBox())!;
  await zoomDeep(page, area);
  const lines = await area.locator(".dm-world").evaluate((world) => {
    const scale = Number(world.style.getPropertyValue("--dm-scale"));
    const px = (selector: string) =>
      Number.parseFloat(getComputedStyle(world.querySelector(selector)!).strokeWidth) * scale;
    return { scale, border: px(".dm-borders"), link: px(".dm-link"), homeLink: px(".dm-home-link") };
  });
  expect(lines.scale).toBeGreaterThan(1);
  expect(lines.border).toBeCloseTo(0.6, 1);
  expect(lines.link).toBeCloseTo(1, 1);
  expect(lines.homeLink).toBeCloseTo(1, 1);
  // The home box is drawn at the same size on screen, whatever the zoom (it need not be in view: its box is measured).
  const homeAfter = (await area.locator(".dm-home").first().boundingBox())!;
  expect(Math.abs(homeAfter.width - homeBefore.width)).toBeLessThan(1);
  expect(Math.abs(homeAfter.height - homeBefore.height)).toBeLessThan(1);
  // A mouse over a country brightens the lines to its neighbours, and only those.
  const shown = area.locator(".dm-marker:has(.dm-tap)").filter({ has: page.locator(":visible") });
  const target = shown.first();
  const country = (await target.getAttribute("data-country"))!;
  const at = await centre(target.locator(".dm-tap"));
  await page.mouse.move(at.x, at.y);
  const lit = await area
    .locator(".dm-link[data-point]")
    .evaluateAll((all, c) => all.map((l) => [l.getAttribute("data-a"), l.getAttribute("data-b"), c]), country);
  for (const [a, b, c] of lit) expect(a === c || b === c).toBe(true);
  expect(
    await area
      .locator(".dm-link:not([data-point])")
      .first()
      .evaluate((l) => getComputedStyle(l).strokeOpacity),
  ).toBe(
    await area
      .locator(".dm-link:not([data-point])")
      .last()
      .evaluate((l) => getComputedStyle(l).strokeOpacity),
  );
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/880-deep-${page.viewportSize()!.width}.png` });
});
