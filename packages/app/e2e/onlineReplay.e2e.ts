// See the replay on the online game over panel (#811), at both configured sizes (844x390 and 1280x800): on the real
// online game screen over a fake server, the panel with See the replay fits with no scroll, its buttons are at least
// 44 px, the keyboard reaches See the replay, New game and Home in that order, See the replay opens the replay screen
// and Close returns to the panel; with the replay function off the panel has no See the replay.
import { expect, test } from "@playwright/test";
import { expectFits, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { menuBody, openMenu } from "./menu.ts";

const PAGE = "/e2e/onlineReplay/index.html";

test("the online game over panel offers See the replay, fits, and opens the replay screen", async ({
  page,
}, testInfo) => {
  await page.goto(`${PAGE}?replay`);
  const panel = page.getByRole("dialog", { name: "Game over" });
  await expect(panel.getByRole("button", { name: "See the replay" })).toBeVisible();
  await expectFits(page, panel);
  await expectNoPageScroll(page);
  await expectTapTargets(page);
  const names = await panel.getByRole("button").evaluateAll((all) => all.map((b) => b.textContent));
  expect(names).toEqual(["See the replay", "New game", "Home"]);
  // The keyboard reaches them in that order, each with its name.
  await panel.getByRole("button", { name: "See the replay" }).focus();
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "New game" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "Home" })).toBeFocused();
  await shoot(page, testInfo, "online-replay", "game-over");

  await panel.getByRole("button", { name: "See the replay" }).click();
  await expect(page.getByRole("navigation", { name: "Replay controls" })).toBeVisible();
  await expectNoPageScroll(page);
  await expectTapTargets(page);
  await shoot(page, testInfo, "online-replay", "replay");
  await openMenu(page);
  await menuBody(page).getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeVisible();
});

test("with the replay function off the online game over panel has no See the replay", async ({ page }) => {
  await page.goto(PAGE);
  const panel = page.getByRole("dialog", { name: "Game over" });
  await expect(panel.getByRole("button", { name: "New game" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "See the replay" })).toHaveCount(0);
});
