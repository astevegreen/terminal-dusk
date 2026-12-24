// A release build's home panel has no Test mode (#911): the developer's fixture shows only on the dev server, which the
// other smoke tests use (home.e2e.ts opens it there). This one runs on the built app, as players get it (builtApp.ts),
// at phone (844x390) and desktop sizes.
import { expect, test } from "@playwright/test";
import { serveBuiltApp } from "./builtApp.ts";

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  // As a dev server started earlier in this worker leaves it (the playtest harness's, e2e/playtest/serve.ts): the build
  // must still be a release build.
  process.env["NODE_ENV"] = "development";
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});

test("the built app's home panel has every entry but Test mode (#911)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(app.url);
  const panel = page.locator(".home-panel");
  await expect(panel.getByRole("button", { name: "Play online" })).toBeVisible();
  for (const name of ["Play against the AI", "Tutorial"])
    await expect(panel.getByRole("button", { name })).toBeVisible();
  await expect(page.getByRole("button", { name: "Test mode" })).toHaveCount(0);
  await expect(page.getByText("Test mode")).toHaveCount(0);
  // Nor the test game Test mode opens, hands of 6 and 3 plays (#1106).
  await expect(page.getByText(/hands of 6/i)).toHaveCount(0);
});

test("the built app gives no playtest read of the game (src/vsAi/playtestProbe.ts)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(app.url);
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(page.getByTestId("status-bar")).toBeVisible();
  expect(await page.evaluate(() => "__tdPlaytest" in globalThis)).toBe(false);
});
