// The home menu's Continue game screen in a real browser (docs/design/screen-layout.md, "Home menu screens"), on a test
// page (continue/) over a fake server: at the phone size (844x390) and the desktop sizes, each state shows its words,
// every button is a whole 44 px tap target, nothing scrolls sideways, and the keyboard reaches each game in order.
import { expect, test } from "@playwright/test";
import { expectTapTargets, shoot } from "./measure.ts";
import { sizesFor } from "./sizes.ts";

const PAGE = "/e2e/continue/index.html";

const WORDS: Record<string, string> = {
  list: "You play LIO, ranked. Your move.",
  empty: "Nothing to continue",
  failed: "Could not read your online games.",
  signedOut: "Sign in under Play online to see your online games.",
};

for (const [state, words] of Object.entries(WORDS)) {
  test(`continue game ${state}: shows its words, keeps tap targets, and does not scroll sideways`, async ({
    page,
  }, testInfo) => {
    for (const size of sizesFor(page)) {
      await page.setViewportSize(size);
      await page.goto(`${PAGE}?state=${state}`);
      await expect(page.getByRole("heading", { level: 1, name: "Continue game" })).toBeVisible();
      await expect(page.getByText(words, { exact: false }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
      const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(noSideScroll, `${size.width}`).toBe(true);
      await expectTapTargets(page);
      await shoot(page, testInfo, "continue", state);
    }
  });
}

test("continue game list: online games newest first, the keyboard walks them, and the saved AI game opens", async ({
  page,
}) => {
  await page.goto(PAGE);
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("You play LIO, ranked. Your move.");
  await expect(rows.nth(1)).toContainText("You play SAE. Your move.");
  await expect(page.getByText("The 2025-2027 game. You play SAE. AI difficulty: Hard.")).toBeVisible();
  const open = page.getByRole("button", { name: "Open" });
  await open.nth(0).focus();
  await page.keyboard.press("Tab");
  await expect(open.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-opened", "match-1");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-opened", "vsAiFuture");
});
