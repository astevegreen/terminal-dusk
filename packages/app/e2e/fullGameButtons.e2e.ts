// For a free player, the home buttons that belong to the Full Game carry a "Full Game" tag, and the side picker they
// open says the game is the free one instead (#913); an owner (the e2e/owner test page) sees neither. Run at both
// configured sizes (844x390 first); screenshots are saved in the test's output folder.
import { expect, test } from "@playwright/test";
import { box, expectNoPageScroll, shoot } from "./measure.ts";
import { OWNER_PAGE } from "./start.ts";

const FREE_BUTTON = "Play the free game: The Thaw (Era 1)";
const FREE_NOTE =
  "the free game: The Thaw (Era 1, 1991–2001) only, 3 turns, on the six-region map (placeholder stabilities, battlegrounds and starting influence)";
const FULL_GAME = [
  {
    button: "Play against the AI",
    note: `The base game, all three eras, is part of the Full Game. This is ${FREE_NOTE}`,
  },
  { button: "Play the 2025-2027 game", note: `The 2025-2027 game is part of the Full Game. This is ${FREE_NOTE}` },
] as const;

test("a free player sees the Full Game's two buttons tagged, each a tap target, with nothing scrolling", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const tags = page.locator(".home-panel .home-tag");
  await expect(tags).toHaveCount(2);
  for (const { button } of FULL_GAME) {
    const entry = page.getByRole("button", { name: `${button} Full Game`, exact: true });
    await expect(entry.locator(".home-tag")).toBeInViewport({ ratio: 1 });
    const size = await box(entry);
    expect(size.height, `${button} height`).toBeGreaterThanOrEqual(44);
    const spill = await entry.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(spill, `${button} words spilling out`).toBeLessThanOrEqual(0);
  }
  await expect(page.getByRole("button", { name: FREE_BUTTON, exact: true })).toBeVisible();
  const scrolls = await page
    .locator(".home-panel")
    .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);
  expect(scrolls, "how far the panel scrolls, down and across").toEqual([0, 0]);
  await expectNoPageScroll(page);
  await shoot(page, testInfo, "913", "free-home");
});

for (const { button, note } of FULL_GAME) {
  test(`a free player's "${button}" opens the free game, and its side picker says so`, async ({ page }, testInfo) => {
    await page.goto("/");
    await page.getByRole("button", { name: `${button} Full Game`, exact: true }).click();
    await expect(page.getByText(note, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play as LIO" })).toBeVisible();
    if (button === FULL_GAME[1].button) await shoot(page, testInfo, "913", "free-side-picker");
  });
}

test("an owner sees no tag and the Full Game's own notes", async ({ page }) => {
  await page.goto(OWNER_PAGE);
  await expect(page.getByRole("button", { name: "Play against the AI", exact: true })).toBeVisible();
  await expect(page.locator(".home-tag")).toHaveCount(0);
  await page.getByRole("button", { name: "Play the 2025-2027 game", exact: true }).click();
  await expect(page.getByText(/^The 2025-2027 game: 11 turns/)).toBeVisible();
  await expect(page.getByText("is part of the Full Game")).toHaveCount(0);
});
