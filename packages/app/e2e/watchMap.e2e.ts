// Watching an online game on the six-region map (#768), at both configured sizes (844x390 and 1280x800): from a watch
// link (the watching/ test page, whose fake server holds the game), the drawn map fills the screen with every country
// clear of the bars, nothing can be picked or answered, and a finished game still shows its map. Screenshots are
// attached. watchStack.e2e.ts watches a game on the local stack; watch.e2e.ts covers a build with no online play.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { countryButtons, decisionButtons } from "./answer.ts";
import { tapRegion } from "./mapTaps.ts";
import { box, coveredOnMap, expectFits, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { menuBody, menuButton, menuClick, openMenu } from "./menu.ts";

const PAGE = "/e2e/watching/index.html";

/** The drawn map fills the screen and shows all 42 countries, none covered, with nothing to pick or answer. */
async function expectTheWatchedMap(page: Page, panelOver = false): Promise<void> {
  const map = page.getByTestId("map-area");
  await expect(map.locator(".dm-marker")).toHaveCount(42);
  const viewport = page.viewportSize()!;
  const mapBox = await box(map);
  expect(mapBox.width).toBeCloseTo(viewport.width, 0);
  expect(mapBox.height).toBeCloseTo(viewport.height, 0);
  // A finished game's panel (#822) sits over the map on purpose: only markers under its own box are excused.
  await expect.poll(() => coveredOnMap(page, panelOver ? "game-over-panel" : undefined)).toEqual([]);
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
  await expectTheWatchedMap(page, true);
  await shoot(page, testInfo, "watch", "finished");
});

test("a finished watched game with a replay falls through to the replay screen (#811)", async ({ page }) => {
  await page.goto(`${PAGE}?over&replay`);
  await expect(page.getByRole("navigation", { name: "Replay controls" })).toBeVisible();
  await expectNoPageScroll(page);
  await expectTapTargets(page);
});

test("a finished watched game whose replay expired says so and keeps the final board (#811)", async ({ page }) => {
  await page.goto(`${PAGE}?over&replay=expired`);
  await openMenu(page);
  await expect(
    menuBody(page).getByText("Replays are kept for 5 days after the game ends. This one has expired."),
  ).toBeInViewport({ ratio: 1 });
  // The final board stays (the watch screen's own "Watching" line is still there, not a replay screen's).
  await expect(menuBody(page).getByText("Watching", { exact: true })).toBeVisible();
});

test("a finished watched game shows the game over panel with Home, which goes where Back goes (#822)", async ({
  page,
}, testInfo) => {
  await page.goto(`${PAGE}?over`);
  const panel = page.getByTestId("game-over-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button", { name: "New game" })).toHaveCount(0);
  await expectFits(page, panel);
  await expectNoPageScroll(page);
  await shoot(page, testInfo, "watch", "game-over-panel");
  await panel.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Terminal Dusk" })).toBeVisible();
});

test("watching a live game has the replay's step controls, fitting with no scroll, each at least 44 px (#780)", async ({
  page,
}, testInfo) => {
  await page.goto(PAGE);
  const bottom = page.locator(".game-bottom");
  for (const name of ["First", "Back", "Play", "Forward", "Last"])
    await expect(bottom.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".replay-move")).toHaveText(/^Move \d+ of \d+$/);
  await expect(page.locator(".replay-move")).toBeInViewport({ ratio: 1 });
  // At the newest move (the only one seen) there is nowhere to go on or back.
  await expect(bottom.getByRole("button", { name: "Last", exact: true })).toBeDisabled();
  await expect(bottom.getByRole("button", { name: "Back", exact: true })).toBeDisabled();
  const scrolls = await bottom.evaluate((el) =>
    [el, ...el.querySelectorAll("*")].some((child) => child.scrollWidth > child.clientWidth + 1),
  );
  expect(scrolls).toBe(false);
  expect((await box(bottom)).right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expectNoPageScroll(page);
  await expectTapTargets(page);
  await shoot(page, testInfo, "watch", "live-controls");
});
