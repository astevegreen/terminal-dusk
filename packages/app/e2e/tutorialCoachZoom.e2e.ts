// The tutorial's coach panel off the countries it asks the player to tap, with the map zoomed in at phone density 2
// and 3, a laptop and a large screen (#1081; the owner's rule: every screen check includes deep zoom). A step that asks
// for a country (placing influence) is reached, the map is wheeled in to its deepest, and then no glowing country's
// middle lies under the coach, and no chip or banner meets it.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerOnce, nextDecision } from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { wheelToDeepest } from "./deepZoom.ts";
import { QHD_MONITOR } from "./sizes.ts";
import { fixRandom, instantMoves, playOpening } from "./start.ts";

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});
test.beforeEach(({ page }) => instantMoves(page));

const GLOWING = '.dm-marker[data-pick="glow"]';

type Box = { left: number; top: number; right: number; bottom: number };

/** What lies under the coach panel now: glowing countries' middles, chips and banners. */
function underCoach(page: Page): Promise<{ glowing: number; meeting: number; panel: Box }> {
  return page.evaluate((glowing) => {
    const box = (el: Element): Box => el.getBoundingClientRect().toJSON() as Box;
    const panel = box(document.querySelector(".tutorial-coach")!);
    const shown = (b: Box): boolean => b.right > b.left && b.bottom > b.top;
    const holding = [...document.querySelectorAll(glowing)]
      .map(box)
      .filter(shown)
      .filter((b) => {
        const x = (b.left + b.right) / 2;
        const y = (b.top + b.bottom) / 2;
        return x > panel.left && x < panel.right && y > panel.top && y < panel.bottom;
      });
    const meeting = [...document.querySelectorAll(".lasting-chips > li:not([data-out]) > *, .move-summary")]
      .map(box)
      .filter(shown)
      .filter((b) => b.left < panel.right && b.right > panel.left && b.top < panel.bottom && b.bottom > panel.top);
    return { glowing: holding.length, meeting: meeting.length, panel };
  }, GLOWING);
}

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

const screens = [
  { name: "phone", size: { width: 844, height: 390 }, scale: 2 },
  { name: "phone, density 3", size: { width: 844, height: 390 }, scale: 3 },
  { name: "laptop", size: { width: 1280, height: 800 }, scale: 2 },
  { name: "large screen", size: QHD_MONITOR, scale: 1 },
];

for (const screen of screens) {
  test(`on a ${screen.name} the coach covers no glowing country and no chip, whole map and zoomed in (#1081)`, async ({
    browser,
  }, testInfo) => {
    // The screens are listed here, so the project's own size would only repeat them.
    test.skip(testInfo.project.name !== "desktop 1280x800", "each screen is made below, once");
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: screen.size, deviceScaleFactor: screen.scale });
    const page = await context.newPage();
    await instantMoves(page);
    await fixRandom(page, 647);
    await page.goto(app.url);
    await page.getByRole("button", { name: "Tutorial" }).click();
    await expect(page.locator(".tutorial-coach")).toBeVisible();
    await playOpening(page);
    // On to the first step that asks for a country. Each answer waits for the next question first: the AI's reply
    // takes a moment, and with no question on screen there is nothing to tap.
    for (let i = 0; i < 40; i++) {
      await nextDecision(page);
      if ((await page.locator(GLOWING).count()) > 0) break;
      await answerOnce(page);
    }
    await expect(page.locator(GLOWING).first()).toBeVisible();
    await frames(page);
    const whole = await underCoach(page);
    expect(whole.glowing, "glowing countries under the coach, whole map").toBe(0);
    expect(whole.meeting, "chips or banners meeting the coach, whole map").toBe(0);

    // Zoomed in over a glowing country (which the coach does not cover), the same.
    const area = page.locator(".dm");
    const glow = (await page.locator(GLOWING).first().boundingBox())!;
    await wheelToDeepest(page, area, { x: glow.x + glow.width / 2, y: glow.y + glow.height / 2 });
    await frames(page);
    const deep = await underCoach(page);
    expect(deep.glowing, "glowing countries under the coach, zoomed in").toBe(0);
    expect(deep.meeting, "chips or banners meeting the coach, zoomed in").toBe(0);
    await context.close();
  });
}
