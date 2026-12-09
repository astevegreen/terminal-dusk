// The home menu and the tutorial's coach on big screens (#879 follow-up): their lengths grow with the one scale
// (typeScale.css, --ui-px) like the game's, so a big screen shows the 1280x800 screen, only larger, and the words,
// which grow with it, never spill out of their boxes. Checked from 1280x800 up to 3840x2160 on the built app; the phone
// (844x390) has no scale, and home.e2e.ts and tutorialCoach.e2e.ts check it as before.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { serveBuiltApp } from "./builtApp.ts";
import { box, expectNoPageScroll, shoot } from "./measure.ts";
import { BIG_SIZES, uiScale } from "./sizes.ts";
import { fixRandom, instantMoves } from "./start.ts";

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});
test.beforeEach(({ page }) => instantMoves(page));

/** Every element under `root` whose words are wider or taller than it (more than a pixel), named by its text. */
const spillers = (page: Page, root: string): Promise<string[]> =>
  page.locator(root).evaluate((el) =>
    [el, ...el.querySelectorAll("*")]
      .filter((e) => !(e instanceof HTMLInputElement) && !e.classList.contains("sr-only"))
      .filter((e) => getComputedStyle(e).overflowY !== "auto")
      // A line set tight (the tag's line-height 1) draws its glyphs' ends a few percent past its box at every size, so
      // the height gets that much slack, in proportion to the box.
      .filter(
        (e) =>
          e.clientWidth > 0 &&
          (e.scrollWidth - e.clientWidth > 1 || e.scrollHeight - e.clientHeight > 1 + e.clientHeight * 0.12),
      )
      .map((e) => `${e.className} ${(e.textContent ?? "").slice(0, 30)}`),
  );

test("the home panel grows with the screen and its words stay inside their boxes", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  let baseline: Record<string, number> | undefined;
  for (const size of BIG_SIZES) {
    await page.setViewportSize(size);
    await page.goto(app.url);
    const panel = page.locator(".home-panel");
    await expect(panel).toBeVisible();
    const title = await page
      .locator(".home-panel h1")
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    const now = {
      "title size": title,
      "Mute button height": (await box(page.locator(".home-sound button"))).height,
    };
    baseline ??= now;
    const label = `${size.width}x${size.height}`;
    for (const [name, value] of Object.entries(now)) {
      const expected = baseline[name]! * uiScale(size);
      expect(Math.abs(value - expected), `${name} at ${label}: ${value}, wanted ${expected}`).toBeLessThanOrEqual(
        Math.max(1.5, expected * 0.02),
      );
    }
    // The panel's width is a third of the screen at most (32vw), so it is as wide as the scale gives, or a little more.
    const width = (await box(panel)).width;
    expect(width, `panel width at ${label}`).toBeGreaterThanOrEqual(260 * uiScale(size) - 1);
    expect(width, `panel width at ${label}`).toBeLessThanOrEqual(Math.min(440 * uiScale(size), size.width / 3) + 1);
    expect(await spillers(page, ".home-panel"), `words spilling out of the home panel at ${label}`).toEqual([]);
    await expectNoPageScroll(page);
    await shoot(page, testInfo, "home-big", `home-${size.height}`);
  }
});

test("the tutorial's coach grows with the screen and its words stay inside their boxes", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  let baseline: Record<string, number> | undefined;
  for (const size of BIG_SIZES) {
    await page.setViewportSize(size);
    await fixRandom(page, 647);
    await page.goto(app.url);
    await page.getByRole("button", { name: "Tutorial" }).click();
    const coach = page.locator(".tutorial-coach");
    await expect(coach).toBeVisible();
    const next = page.getByRole("button", { name: "Next" });
    await expect(next).toBeVisible();
    const now = {
      "coach width": (await box(coach)).width,
      "Next height": (await box(next)).height,
      "coach text size": await coach.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize)),
    };
    baseline ??= now;
    const label = `${size.width}x${size.height}`;
    for (const [name, value] of Object.entries(now)) {
      const expected = baseline[name]! * uiScale(size);
      expect(Math.abs(value - expected), `${name} at ${label}: ${value}, wanted ${expected}`).toBeLessThanOrEqual(
        Math.max(1.5, expected * 0.02),
      );
    }
    expect(await spillers(page, ".tutorial-coach"), `words spilling out of the coach at ${label}`).toEqual([]);
    const body = await coach.locator(".tutorial-coach-body").evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(body, `the coach's words scroll at ${label}`).toBeLessThanOrEqual(1);
    await shoot(page, testInfo, "coach-big", `coach-${size.height}`);
  }
});
