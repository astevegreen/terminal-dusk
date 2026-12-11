// The score track and Escalation on screen (A15, #448): test mode's map has scoring, so the region shows there at
// a phone held upright, held sideways and at desktop size, with no sideways scroll; the six-region map's too (R24).
// Set TRACKS_SHOTS to a folder to save a screenshot at each size.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { questionOf } from "./answer.ts";

const SIZES = [
  { name: "phone-375", width: 375, height: 667 },
  { name: "phone-844", width: 844, height: 390 },
  { name: "desktop", width: 1280, height: 800 },
];

async function noSideScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

for (const size of SIZES) {
  test(`test mode shows the score track and Escalation at ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/");
    await page.getByRole("button", { name: "Test mode" }).click();
    const tracks = page.getByTestId("tracks");
    await expect(tracks).toBeVisible();
    await expect(tracks.getByRole("meter", { name: "Score track" })).toHaveAttribute("aria-valuemax", "20");
    await expect(tracks).toContainText("Score: even");
    await expect(tracks).toContainText("LIO wins at LIO 20");
    await expect(tracks).toContainText("SAE wins at SAE 20");
    await expect(tracks).toContainText(/Escalation \d of 6: .+\. Closed: /);
    const box = await tracks.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
    expect(await noSideScroll(page)).toBe(true);
    if (process.env["TRACKS_SHOTS"])
      await page.screenshot({ path: `${process.env["TRACKS_SHOTS"]}/tracks-${size.name}.png` });
  });
}

// R24 (#458): the six-region map has its own scoring now, 20 steps to each end; since #515 it starts 7 steps towards SAE.
test("the six-region map shows its 20-step score track, starting 7 steps towards SAE, with no sideways scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)", exact: true }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  const tracks = page.getByTestId("tracks");
  await expect(tracks.getByRole("meter", { name: "Score track" })).toHaveAttribute("aria-valuemax", "20");
  await expect(tracks.getByRole("meter", { name: "Score track" })).toHaveAttribute("aria-valuenow", "7");
  await expect(tracks).toContainText("Score: SAE 7");
  await expect(tracks).toContainText("LIO wins at LIO 20");
  await expect(tracks).toContainText("SAE wins at SAE 20");
  expect(await noSideScroll(page)).toBe(true);
});
