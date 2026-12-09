// A quieter map (#880) and region names as map lettering (#881), in the six-region game at 844x390 and 1280x800, on a
// screen of device scale 3 (owner, 3 Dec 2026: every screen check includes deep zoom at phone density and on large
// screens). On the whole map: no region rectangle, a wash per region, home boxes in the game's style, and region names
// that share no box or fill with a country's plaque. Zoomed in deep: the lines are still hairlines on screen, the home
// box keeps its size, a country's lines brighten under the mouse. With SHOTS_DIR set it saves a screenshot of each.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { centre, startOnWholeMap, zoomDeep } from "./deepZoom.ts";

test.use({ deviceScaleFactor: 3 });

const SHOTS = process.env["SHOTS_DIR"];

/** Each line's two ends, as "a-b", in drawing order. */
const ends = (links: Locator): Promise<string[]> =>
  links.evaluateAll((all) => all.map((l) => `${l.getAttribute("data-a")}-${l.getAttribute("data-b")}`));

/** The lines that join `country` to a neighbour. */
const linksOf = (area: Locator, country: string): Locator =>
  area.locator(`.dm-link[data-a="${country}"], .dm-link[data-b="${country}"]`);

/**
 * A country with neighbours whose marker lies wholly inside the map's clipped view, and is the topmost thing at its
 * middle: the pointer there is really over it (a marker beyond the view's edge is not, whatever `:visible` says).
 */
const countryInView = (area: Locator): Promise<string> =>
  area.evaluate((root) => {
    const view = root.querySelector(".dm-view")!.getBoundingClientRect();
    for (const marker of root.querySelectorAll<HTMLElement>(".dm-marker")) {
      const id = marker.dataset["country"]!;
      const tap = marker.querySelector(".dm-tap")?.getBoundingClientRect();
      if (tap === undefined || root.querySelector(`.dm-link[data-a="${id}"], .dm-link[data-b="${id}"]`) === null)
        continue;
      const x = tap.left + tap.width / 2;
      const y = tap.top + tap.height / 2;
      const inside =
        tap.left > view.left + 8 &&
        tap.right < view.right - 8 &&
        tap.top > view.top + 8 &&
        tap.bottom < view.bottom - 8;
      if (inside && marker.contains(document.elementFromPoint(x, y))) return id;
    }
    throw new Error("no country with neighbours is in view");
  });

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
  const area = await startOnWholeMap(page);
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

test("a region's tint is a wash, not a solid colour: every tint runs through the soft filter, whose fill is a fraction", async ({
  page,
}) => {
  const area = await startOnWholeMap(page);
  // The tint's own opacity is 1 (the era themes), so the softness is the filter's alone.
  const looks = await area
    .locator(".dm-tint")
    .evaluateAll((all) =>
      all.map((el) => ({ filter: getComputedStyle(el).filter, fillOpacity: getComputedStyle(el).fillOpacity })),
    );
  expect(looks).toHaveLength(6);
  for (const look of looks) expect(look.filter).toContain("#dm-wash-edge");
  const slopes = await area
    .locator("#dm-wash-edge feComponentTransfer feFuncA")
    .evaluateAll((all) => all.map((f) => Number(f.getAttribute("slope"))));
  expect(slopes).toHaveLength(2);
  expect(Math.min(...slopes)).toBeLessThanOrEqual(0.3);
  expect(Math.max(...slopes)).toBeGreaterThan(1);
  expect(await area.locator("#dm-wash-edge").count()).toBe(1);
});

test("a region's name is lettering of its own: capitals, wide-spaced, larger than a country's name, with no box or fill shared with a plaque", async ({
  page,
}) => {
  const area = await startOnWholeMap(page);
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
  const area = await startOnWholeMap(page);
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
  // A mouse over a country that is in view brightens the lines to its neighbours, and only those.
  const country = await countryInView(area);
  const target = area.locator(`.dm-marker[data-country="${country}"]`);
  const at = await centre(target.locator(".dm-tap"));
  await page.mouse.move(at.x, at.y);
  const lit = area.locator(".dm-link[data-point]");
  await expect(lit).not.toHaveCount(0);
  expect(await ends(lit)).toEqual(await ends(linksOf(area, country)));
  const strokeOpacity = (links: Locator) => links.first().evaluate((l) => Number(getComputedStyle(l).strokeOpacity));
  expect(await strokeOpacity(lit)).toBeGreaterThan(await strokeOpacity(area.locator(".dm-link:not([data-point])")));
  // Moving off the country puts them out again.
  await page.mouse.move(at.x, 0);
  await expect(area.locator(".dm-link[data-point]")).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/880-deep-${page.viewportSize()!.width}.png` });
});

test("a tapped country's own lines are lit, and only its own (its details box is open)", async ({ page }) => {
  // Only a phone's whole map draws badges whose tap opens the details box without zooming (see mouseZoom.e2e.ts).
  await page.setViewportSize({ width: 844, height: 390 });
  const area = await startOnWholeMap(page);
  const country = await countryInView(area);
  const marker = area.locator(`.dm-marker[data-country="${country}"]`);
  const name = (await marker.getAttribute("title"))!;
  const at = await centre(marker.locator(".dm-tap"));
  await page.mouse.click(at.x, at.y);
  await expect(area.getByRole("dialog", { name })).toBeVisible();
  const lit = area.locator(".dm-link[data-lit]");
  await expect(lit).not.toHaveCount(0);
  expect(await ends(lit)).toEqual(await ends(linksOf(area, country)));
});

test("a pointer cancel or a lost pointer capture puts out the lines a mouse had lit", async ({ page }) => {
  const area = await startOnWholeMap(page);
  await zoomDeep(page, area);
  const country = await countryInView(area);
  const at = await centre(area.locator(`.dm-marker[data-country="${country}"] .dm-tap`));
  for (const kind of ["pointercancel", "lostpointercapture"]) {
    await page.mouse.move(at.x, at.y - 1);
    await page.mouse.move(at.x, at.y);
    await expect(area.locator(".dm-link[data-point]"), kind).not.toHaveCount(0);
    // The event comes with no pointerout, as when a drag takes the pointer's capture.
    await area.locator(".dm-view").dispatchEvent(kind);
    await expect(area.locator(".dm-link[data-point]"), kind).toHaveCount(0);
    // Off the marker and back on, so the next round's pointerover is a new one.
    await page.mouse.move(at.x, 0);
  }
});
