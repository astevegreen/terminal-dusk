import { expect, test } from "@playwright/test";
import { expectTapTargets } from "./measure.ts";
import { logButton, openDetails } from "./menu.ts";

const REGIONS = ["status-bar", "map-area", "hand", "opponent", "this-game", "contingency", "log", "prompt"];

test("game screen: every region is visible, nothing scrolls sideways, buttons are at least 44 px", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Test mode" }).click();
  // The details show in the panel the menu's Details button opens (L10, #490; #770), so each region is checked with
  // it open. The hand strip (L6, #486) and the thin banner with the question are always on screen; the answer buttons'
  // region takes room only when a decision has buttons. The log is in the drawer the Log button opens.
  const shownWith: [(() => Promise<void>) | null, string[]][] = [
    [null, ["status-bar", "map-area", "hand", "prompt"]],
    [() => openDetails(page), ["opponent", "this-game", "contingency"]],
    [() => logButton(page).click(), ["log"]],
  ];
  expect(shownWith.flatMap(([, ids]) => ids).sort()).toEqual([...REGIONS].sort());
  for (const [open, ids] of shownWith) {
    await open?.();
    for (const id of ids) await expect(page.getByTestId(id)).toBeVisible();
  }
  // Test mode plays on the test map (issue #366); map.e2e.ts checks its badges.
  await expect(page.getByTestId("map-area")).not.toContainText("No map in this game");

  const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noSideScroll).toBe(true);

  await expectTapTargets(page);
});
