// Watching an online game on the six-region map (#768), at both configured sizes (844x390 and 1280x800): from a watch
// link (the watching/ test page, whose fake server holds the game), the drawn map fills the screen with every country
// clear of the bars, nothing can be picked or answered, and a finished game still shows its map. Screenshots are
// attached. watchStack.e2e.ts watches a game on the local stack; watch.e2e.ts covers a build with no online play.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { countryButtons, decisionButtons } from "./answer.ts";
import { tapRegion } from "./mapTaps.ts";
import { box, coveredOnMap, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { menuBody, menuButton, menuClick, openMenu } from "./menu.ts";

const PAGE = "/e2e/watching/index.html";

/** The drawn map fills the screen and shows all 42 countries, none covered, with nothing to pick or answer. */
async function expectTheWatchedMap(page: Page): Promise<void> {
  const map = page.getByTestId("map-area");
  await expect(map.locator(".dm-marker")).toHaveCount(42);
  const viewport = page.viewportSize()!;
  const mapBox = await box(map);
  expect(mapBox.width).toBeCloseTo(viewport.width, 0);
  expect(mapBox.height).toBeCloseTo(viewport.height, 0);
  await expect.poll(() => coveredOnMap(page)).toEqual([]);
  await expect(countryButtons(page)).toHaveCount(0);
  await expect(decisionButtons(page)).toHaveCount(0);
  await expectNoPageScroll(page);
  await expectTapTargets(page);
}

test("watching a live online game draws the six-region map, read-only", async ({ page }, testInfo) => {
  await page.goto(PAGE);
  await openMenu(page);
  await expect(menuBody(page).getByText("Watching", { exact: true })).toBeVisible();
  await expect(menuBody(page).getByText(/^Waiting for (LIO|SAE)$/)).toBeVisible();
  await menuButton(page).click();
  await expect(menuBody(page)).toBeHidden();
  await expectTheWatchedMap(page);
  await shoot(page, testInfo, "watch", "live");

  // A region opens up to its countries, and Whole map goes back.
  const map = page.getByTestId("map-area");
  await tapRegion(page, "Europe");
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(() => coveredOnMap(page)).toEqual([]);

  await menuClick(page, "Back");
  await expect(page.getByRole("heading", { name: "Terminal Dusk" })).toBeVisible();
});

test("watching a finished online game still draws its map", async ({ page }, testInfo) => {
  await page.goto(`${PAGE}?over`);
  await openMenu(page);
  await expect(menuBody(page).getByText("The replay is not available yet.")).toBeInViewport({ ratio: 1 });
  await shoot(page, testInfo, "watch", "finished-menu");
  await menuButton(page).click();
  await expect(menuBody(page)).toBeHidden();
  await expectTheWatchedMap(page);
  await shoot(page, testInfo, "watch", "finished");
});
