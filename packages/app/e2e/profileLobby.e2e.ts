// The profile screen opened from the online lobby (#842), on a test page (profileLobby/) with a fake server: at the
// phone size (844x390) and the desktop sizes, "My profile" is a whole 44 px tap target, opens the player's rating and
// record, nothing scrolls sideways, and Back returns to the lobby.
import { expect, test } from "@playwright/test";
import { expectTapTargets } from "./measure.ts";
import { sizesFor } from "./sizes.ts";

test("my profile opens from the lobby, shows the rating, and Back returns", async ({ page }) => {
  for (const size of [...sizesFor(page), { width: 375, height: 667 }]) {
    await page.setViewportSize(size);
    await page.goto("/e2e/profileLobby/index.html");
    await expectTapTargets(page);
    await page.getByRole("button", { name: "My profile" }).click();
    await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
    await expect(page.getByTestId("rating")).toHaveText("Rating: 1512");
    await expect(page.getByTestId("record-lio")).toHaveText("As LIO: 4 won, 2 lost, 1 drawn");
    const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(noSideScroll, `${size.width}`).toBe(true);
    await expectTapTargets(page);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Play online" })).toBeVisible();
  }
});

// The options already set look set (27 Dec 2026 playtest, pictures S7), not only for a screen reader.
test("the chosen option of each group looks chosen, and only that one", async ({ page }) => {
  await page.goto("/e2e/profileLobby/index.html");
  await expect(page.getByRole("heading", { name: "New game" })).toBeVisible();
  const groups = await page.locator("fieldset").evaluateAll((all) =>
    all.map((group) =>
      [...group.querySelectorAll("button")].map((b) => ({
        chosen: b.getAttribute("aria-pressed") === "true",
        look: `${getComputedStyle(b).backgroundColor} ${getComputedStyle(b).fontWeight}`,
      })),
    ),
  );
  expect(groups.length).toBeGreaterThan(1);
  for (const group of groups) {
    const on = group.filter((b) => b.chosen).map((b) => b.look);
    expect(on).toHaveLength(1);
    expect(group.filter((b) => !b.chosen).map((b) => b.look)).not.toContain(on[0]);
  }
});
