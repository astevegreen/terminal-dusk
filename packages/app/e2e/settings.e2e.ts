// The home menu's Settings screen at phone and desktop size: it opens from the home panel, holds the move speed, the
// volume and the AI difficulty within the screen, every control is a 44 px tap target, and Back returns home.
import { expect, test } from "@playwright/test";
import { box, expectNoPageScroll } from "./measure.ts";

test("Settings holds the speed, volume and difficulty, fits the screen, and Back returns home", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Move speed" })).toBeVisible();
  await expect(page.getByRole("group", { name: "AI difficulty" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Volume" })).toBeInViewport({ ratio: 1 });
  for (const control of await page.locator("main.screen button, main.screen label").all()) {
    const size = await box(control);
    expect(size.height).toBeGreaterThanOrEqual(44);
    expect(size.width).toBeGreaterThanOrEqual(44);
  }
  await expectNoPageScroll(page);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Terminal Dusk" })).toBeVisible();
});
