// The tech race track in the status strip (#882, option F3), at 844x390 and 1280x800 (the two projects), in each era's
// theme: it sits in its own column between the score track and Escalation, the same way round as the score track, and
// the strip still fits and keeps its height. A phone reads "Tech LIO +1" and a large screen "LIO holds Networks and Orbit"
// (parity at the start of the game reads "Tech even" and "Tech race even"). Tapping it opens the panel of four steps,
// Escape closes it with the keyboard back on the track, and Details lists the tech race. Set TECH_SHOTS to a folder to
// save a screenshot of the strip and of the open panel at each size.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { box, expectNoPageScroll, expectTapTargets } from "./measure.ts";
import { openDetails } from "./menu.ts";
import { isLarge } from "./sizes.ts";
import { startSixRegionGame } from "./start.ts";

const THEMES = ["terminal", "newsDesk", "dashboard"];
const track = (page: Page) => page.getByTestId("tech-track");
const button = (page: Page) => track(page).getByRole("button", { name: /^Tech race:/ });

async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env["TECH_SHOTS"];
  if (dir) await page.screenshot({ path: `${dir}/882-${name}-${page.viewportSize()!.width}.png` });
}

for (const theme of THEMES) {
  test(`the tech race track shows beside the score track in the ${theme} theme, and the strip still fits`, async ({
    page,
  }) => {
    const size = page.viewportSize()!;
    await startSixRegionGame(page);
    await page.locator(".game").evaluate((el, name) => el.setAttribute("data-theme", name), theme);
    const strip = page.locator(".game-top");
    await expect(track(page)).toBeVisible();
    const parts = [".track-score", '[data-testid="tech-track"]', ".track-escalation", '.side-chip[data-side="sae"]'];
    let right = 0;
    for (const selector of parts) {
      const b = await box(strip.locator(selector));
      expect(b.left, selector).toBeGreaterThanOrEqual(right - 0.5);
      right = b.right;
    }
    expect((await box(strip)).height).toBeLessThanOrEqual(isLarge(size) ? 52 + 0.5 : 44);
    const tech = await box(button(page));
    expect(tech.width).toBeGreaterThanOrEqual(44);
    expect(tech.height).toBeGreaterThanOrEqual(44);
    expect(tech.bottom).toBeLessThanOrEqual((await box(strip)).bottom + 0.5);
    await expect(track(page)).toBeInViewport({ ratio: 1 });
    await expectNoPageScroll(page);
    await expectTapTargets(page);
    if (theme === "terminal") await shoot(page, "strip");
  });
}

test("the track reads the phone's words or the large screen's, at parity to start", async ({ page }) => {
  await startSixRegionGame(page);
  const shown = page.locator(isLarge(page.viewportSize()!) ? ".tech-label .strip-long" : ".tech-label .strip-short");
  await expect(shown).toBeVisible();
  await expect(shown).toHaveText(isLarge(page.viewportSize()!) ? "Tech race even" : "Tech even");
  const hidden = page.locator(isLarge(page.viewportSize()!) ? ".tech-label .strip-short" : ".tech-label .strip-long");
  await expect(hidden).toBeHidden();
});

test("the longest wording, four steps held, still fits the strip with nothing overlapping", async ({ page }) => {
  await startSixRegionGame(page);
  await page.locator(".tech-label .strip-long").evaluate((el) => {
    el.textContent = "SAE holds Networks and Orbit, AI, Hypersonics and Quantum Computing";
  });
  await page.locator(".tech-label .strip-short").evaluate((el) => {
    el.textContent = "Tech SAE +4";
  });
  const strip = await box(page.locator(".game-top"));
  const escalation = await box(page.locator(".track-escalation"));
  const score = await box(page.locator(".track-score"));
  const tech = await box(track(page));
  expect(tech.left).toBeGreaterThanOrEqual(score.right - 0.5);
  expect(tech.right).toBeLessThanOrEqual(escalation.left + 0.5);
  expect(tech.right).toBeLessThanOrEqual(strip.right);
  // Wrapping the long words onto more lines must not push the track's bottom out of the strip, nor the strip taller.
  expect(tech.bottom).toBeLessThanOrEqual(strip.bottom + 0.5);
  expect(tech.top).toBeGreaterThanOrEqual(strip.top - 0.5);
  expect(strip.height).toBeLessThanOrEqual(isLarge(page.viewportSize()!) ? 52 + 0.5 : 44);
  await expectNoPageScroll(page);
});

test("a tap opens the four steps with costs, powers and holders; Escape closes it and the keyboard goes back", async ({
  page,
}) => {
  await startSixRegionGame(page);
  await button(page).click();
  const panel = page.getByRole("dialog", { name: "Tech race" });
  await expect(panel).toBeVisible();
  for (const [name, cost] of [
    ["Networks and Orbit", 1],
    ["AI", 2],
    ["Hypersonics", 3],
    ["Quantum Computing", 4],
  ] as const)
    await expect(panel).toContainText(`${name}, cost ${cost}: nobody holds it`);
  await expect(panel).toContainText("+1 to the result of each of the side's interventions");
  const size = page.viewportSize()!;
  const b = (await panel.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(size.width);
  expect(b.y + b.height).toBeLessThanOrEqual(size.height);
  await expectTapTargets(page);
  await shoot(page, "panel");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(button(page)).toBeFocused();
});

test("Details lists the tech race too", async ({ page }) => {
  await startSixRegionGame(page);
  await openDetails(page);
  const section = page.getByTestId("tech-race-details");
  await expect(section).toBeVisible();
  await expect(section).toContainText("Quantum Computing, cost 4");
});
