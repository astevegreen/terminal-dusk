// The replay viewer on the map-first game screen (#493; docs/design/screen-layout.md), run at both configured sizes
// (844x390 and 1280x800). A finished six-region game against the AI is watched back: the drawn map fills the
// screen, the replay controls sit at the bottom edge, where a replay has no hand (#770), Close and the seed check
// are in the strip's menu, both hands are in the Details panel, and stepping forward changes the influence on the
// map and lights the countries that step touched. Screenshots are attached.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { box, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { playToGameOver } from "./finishGame.ts";
import { menuBody, menuClick, openDetails, openMenu } from "./menu.ts";
import { fixRandom } from "./start.ts";

/** Every country marker's text (its name and influence), so two steps' maps can be compared. */
const markers = (page: Page): Promise<string[]> =>
  page
    .getByTestId("map-area")
    .locator(".dm-marker")
    .evaluateAll((all) => all.map((el) => el.textContent ?? ""));

test("replay: the map fills the screen, the controls sit at the bottom edge, and a step lights what it touched", async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await fixRandom(page, 1);
  await playToGameOver(page);
  await menuClick(page, "Watch replay");
  const step = page.locator(".replay-move");
  await expect(step).toHaveText(/^Move 1 of \d+$/);
  const total = Number(/of (\d+)$/.exec(await step.innerText())![1]);
  const viewport = page.viewportSize()!;

  // The map is the whole screen, edge to edge, and the page never scrolls.
  const map = page.getByTestId("map-area");
  await expect(map.locator(".dm-marker").first()).toBeVisible();
  const mapBox = await box(map);
  expect(mapBox.left).toBeCloseTo(0, 0);
  expect(mapBox.top).toBeCloseTo(0, 0);
  expect(mapBox.width).toBeCloseTo(viewport.width, 0);
  expect(mapBox.height).toBeCloseTo(viewport.height, 0);
  await expectNoPageScroll(page);

  // The controls are one landmark, at the bottom edge beside the strip's counts, which takes at most 15% of the
  // height; the status strip at most 12%.
  const topBar = page.locator(".game-top");
  await expect(page.getByRole("navigation", { name: "Replay controls" })).toHaveCount(1);
  await expect(page.locator(".game-bottom").getByRole("navigation", { name: "Replay controls" })).toBeVisible();
  // All five are on the screen in full, none scrolled out of the bottom edge.
  for (const name of ["First", "Back", "Forward", "Last"])
    await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(step).toBeInViewport({ ratio: 1 });
  await expect(topBar.getByTestId("status-bar")).toBeVisible();
  expect((await box(topBar)).height).toBeLessThanOrEqual(viewport.height * 0.12);
  const bottom = await box(page.locator(".game-bottom"));
  expect(viewport.height - bottom.top).toBeLessThanOrEqual(viewport.height * 0.15);
  await expectTapTargets(page);
  await shoot(page, testInfo, "replay", "first-step");

  // Forward to the first step that touched a country: it lights up, and the map's influence differs from the step
  // before.
  const touched = map.locator('.dm-marker[data-touched="true"]');
  let before = await markers(page);
  for (let k = 1; k < total && (await touched.count()) === 0; k++) {
    before = await markers(page);
    await page.getByRole("button", { name: "Forward", exact: true }).click();
    await expect(step).toHaveText(`Move ${k + 1} of ${total}`);
  }
  await expect(touched.first()).toBeVisible();
  expect(await markers(page)).not.toEqual(before);
  await shoot(page, testInfo, "replay", "touched");

  // Both hands are in the Hands button's sheet (#780).
  await page.getByRole("button", { name: /^Both hands, \d+ cards$/ }).click();
  const hands = page.getByRole("dialog", { name: "Both hands" });
  await expect(hands.getByText(/^LIO hand \(\d+\)$/)).toBeVisible();
  await expect(hands.getByText(/^SAE hand \(\d+\)$/)).toBeVisible();
  await expectTapTargets(page);
  await hands.getByRole("button", { name: "Close", exact: true }).click();
  await openDetails(page);
  const details = page.getByRole("dialog", { name: "Game details" });
  await expectTapTargets(page);
  await expectNoPageScroll(page);
  await shoot(page, testInfo, "replay", "details-open");
  await details.getByRole("button", { name: "Close", exact: true }).click();

  // The last step: the page still unscrolled, with Close in the menu.
  await page.getByRole("button", { name: "Last", exact: true }).click();
  await openMenu(page);
  await expect(menuBody(page).getByRole("button", { name: "Close", exact: true })).toBeVisible();
  await expectNoPageScroll(page);
  expect((await box(topBar)).height).toBeLessThanOrEqual(viewport.height * 0.12);
  await shoot(page, testInfo, "replay", "last-step");

  // The Details panel holds the seed check; the result is in the status strip.
  await openDetails(page);
  await expect(details.getByText(/^Seed checked: \S+$/)).toBeVisible();
  await expectNoPageScroll(page);
});
