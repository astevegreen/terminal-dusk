// Big screens (#879; docs/design/screen-layout.md, principle 6): from 1280x800 up to 3840x2160 the furniture (the
// status strip, the hand strip and its chips, the map's plaques) grows in step with the screen, so a big screen looks
// like the 1280x800 one, only larger. One scale drives them all (typeScale.css, --ui-px). At each size the pieces' sizes
// are the 1280x800 sizes times the scale, nothing overlaps or scrolls, every tap target is at least 44 px, and "Whole
// map" still keeps every country clear of the furniture. A screenshot at each size is saved in the test's output
// folder and attached. The phone (844x390) is the other project and has no scale.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { stripChips } from "./answer.ts";
import { box, coveredOnMap, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { BIG_SIZES, uiScale } from "./sizes.ts";
import { startSixRegionGame } from "./start.ts";

type Drawn = { w: number; h: number; targetW: number; targetH: number; readW: number; readH: number };

/**
 * A country's drawn plaque or badge and its marker (the tap target) on screen, in px, with the map showing `form`.
 * Which form a country shows is the fit rule's, so the test sets the form for one measure and puts it back: both
 * forms are measured at every size. readW and readH are the form's size settings as mapControl.ts reads them for taps
 * (getComputedStyle, then parseFloat): a setting that is not a registered length reads as a calc() string, NaN.
 */
const drawnIn = (page: Page, form: "plaque" | "badge"): Promise<Drawn> =>
  page.locator(".dm-world").evaluate((world: HTMLElement, shown) => {
    const was = world.dataset["form"];
    world.dataset["form"] = shown;
    const marker = world.querySelector(".dm-marker")!;
    const drawn = marker.querySelector(shown === "plaque" ? ".dm-plaque" : ".dm-badge")!.getBoundingClientRect();
    const target = marker.getBoundingClientRect();
    const read = (name: string): number => Number.parseFloat(getComputedStyle(world).getPropertyValue(name));
    if (was === undefined) delete world.dataset["form"];
    else world.dataset["form"] = was;
    return {
      w: drawn.width,
      h: drawn.height,
      targetW: target.width,
      targetH: target.height,
      readW: read(`--map-${shown}-w`),
      readH: read(`--map-${shown}-h`),
    };
  }, form);

/** The sizes of the pieces, in px, as they are on this page now. */
async function pieces(page: Page): Promise<Record<string, number>> {
  const strip = await box(page.getByTestId("hand"));
  const status = await box(page.getByTestId("status-bar"));
  const chip = await box(stripChips(page).first());
  const plaque = await drawnIn(page, "plaque");
  const badge = await drawnIn(page, "badge");
  const tool = await box(page.locator(".dm-tools button").first());
  const font = await page.locator(".game").evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  return {
    font,
    "hand strip height": strip.height,
    "status strip height": status.height,
    "first chip height": chip.height,
    "plaque width": plaque.w,
    "plaque height": plaque.h,
    "badge width": badge.w,
    "badge height": badge.h,
    "map tool height": tool.height,
  };
}

/**
 * Each form's tap target holds all of what is drawn and is at least 44 px each way (#879: a badge grows past 44), and
 * the size the tap code reads is the size drawn, so a tap on the drawn piece lands on its country.
 */
async function expectTargetsHoldDrawn(page: Page, size: string): Promise<void> {
  for (const form of ["plaque", "badge"] as const) {
    const d = await drawnIn(page, form);
    const wanted = { w: Math.max(44, d.w), h: Math.max(44, d.h) };
    expect(d.targetW, `the ${form}'s tap target width at ${size}`).toBeGreaterThanOrEqual(wanted.w - 0.5);
    expect(d.targetH, `the ${form}'s tap target height at ${size}`).toBeGreaterThanOrEqual(wanted.h - 0.5);
    expect(d.readW, `the ${form} width the tap code reads at ${size}`).toBeCloseTo(d.w, 0);
    expect(d.readH, `the ${form} height the tap code reads at ${size}`).toBeCloseTo(d.h, 0);
  }
}

test("from 1280x800 to 3840x2160 the furniture grows with one scale, and the map stays the board", async ({
  page,
}, testInfo) => {
  // The test sets every size itself, so either project runs the same four sizes.
  test.setTimeout(120_000);
  let baseline: Record<string, number> | undefined;
  for (const size of BIG_SIZES) {
    await page.setViewportSize(size);
    const map = await startSixRegionGame(page);
    await map.getByRole("button", { name: "Whole map" }).click();
    const scale = uiScale(size);
    const now = await pieces(page);
    baseline ??= now;
    for (const [name, value] of Object.entries(now)) {
      const expected = baseline[name]! * scale;
      expect(
        Math.abs(value - expected),
        `${name} at ${size.width}x${size.height}: ${value}, wanted ${expected}`,
      ).toBeLessThanOrEqual(Math.max(1.5, expected * 0.02));
    }
    await expectTargetsHoldDrawn(page, `${size.width}x${size.height}`);
    await expectNoPageScroll(page);
    await expectTapTargets(page);
    expect(await coveredOnMap(page), `${size.width}x${size.height}`).toEqual([]);
    await shoot(page, testInfo, "big", `screen-${size.height}`);
  }
});
