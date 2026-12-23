// The opening bid's reveal stays readable (#1086), at both configured sizes: at the Normal move speed the line
// "Opening bid: LIO 5, SAE 1. ..." is still on the screen 2 seconds after the bid (the placing prompt's order line is
// in src/placingOrder.test.tsx).
import { expect, test } from "@playwright/test";
import { decisionButtons, questionOf } from "./answer.ts";
import { box } from "./measure.ts";
import { openOwnerGame } from "./start.ts";

test("the opening bid's result is still on screen 2 s after the bid", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("move.speed", "normal"));
  await openOwnerGame(page, "Play against the AI");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toContainText("bid in secret");
  await decisionButtons(page).first().click();
  const bidAt = Date.now();
  await expect.poll(() => Date.now() - bidAt, { timeout: 5000 }).toBeGreaterThanOrEqual(2000);
  await expect(page.getByTestId("beat-line")).toContainText(/Opening bid: LIO \d+, SAE \d+\./);
});

const SCREENS = [
  { width: 667, height: 375 },
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
  { width: 2560, height: 1440 },
];
for (const size of SCREENS) {
  // Playtest round 3: 11 of 20 testers saw the bid's explanation run off the screen's edge, and one had the list of a
  // Contingency deck's cards, open to help choose a number, lie over the numbers.
  test(`the bid's explanation shows whole and a deck's list covers no number, at ${size.width}x${size.height}`, async ({
    page,
  }, testInfo) => {
    // The screens are listed here, so the project's own size would only repeat them.
    test.skip(testInfo.project.name !== "desktop 1280x800", "each screen is listed above, once");
    await page.setViewportSize(size);
    await openOwnerGame(page, "Play against the AI");
    await page.getByRole("button", { name: "Play as LIO" }).click();
    await expect(questionOf(page)).toContainText("bid in secret");
    await page.evaluate(() => document.fonts.ready);
    const banner = page.getByTestId("decision");
    const bar = await box(banner);
    const note = await box(banner.locator(".decision-note"));
    expect(note.left).toBeGreaterThanOrEqual(0);
    expect(note.right).toBeLessThanOrEqual(size.width);
    expect(note.top).toBeGreaterThanOrEqual(bar.top - 0.5);
    expect(note.bottom).toBeLessThanOrEqual(bar.bottom + 0.5);
    expect(await banner.evaluate((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)).toBe(
      false,
    );
    const bids = decisionButtons(page);
    await expect(bids).toHaveCount(6);
    await page.screenshot({ path: testInfo.outputPath("bid.png") });

    await page.getByTestId("deck-lio").click();
    const list = await box(page.getByTestId("deck-list"));
    expect(list.top).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 6; i++) {
      const bid = await box(bids.nth(i));
      const apart =
        list.right <= bid.left || list.left >= bid.right || list.bottom <= bid.top || list.top >= bid.bottom;
      expect(apart, `the list covers number ${i + 1}`).toBe(true);
    }
    await page.screenshot({ path: testInfo.outputPath("deck-list.png") });
  });
}
