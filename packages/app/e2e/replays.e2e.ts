// The home menu's Replays screen in a real browser (docs/design/screen-layout.md, "Home menu screens"), on a test page
// (replays/) over a fake server: at the phone size (844x390) and the desktop sizes, each state shows its words, every
// button is a whole 44 px tap target, nothing scrolls sideways, and the keyboard reaches each Watch replay in order.
import { expect, test } from "@playwright/test";
import { expectTapTargets, shoot } from "./measure.ts";
import { sizesFor } from "./sizes.ts";

const PAGE = "/e2e/replays/index.html";

const WORDS: Record<string, string> = {
  list: "You played LIO. Game over: you won. Ended today",
  empty: "No finished online games in the last 5 days.",
  failed: "Cannot reach the server.",
  signedOut: "Sign in to see the replays of your online games.",
};

for (const [state, words] of Object.entries(WORDS)) {
  test(`replays ${state}: shows its words, keeps tap targets, and does not scroll sideways`, async ({
    page,
  }, testInfo) => {
    for (const size of sizesFor(page)) {
      await page.setViewportSize(size);
      await page.goto(`${PAGE}?state=${state}`);
      await expect(page.getByRole("heading", { level: 1, name: "Replays" })).toBeVisible();
      await expect(page.getByText(words, { exact: false }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
      const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(noSideScroll, `${size.width}`).toBe(true);
      await expectTapTargets(page);
      await shoot(page, testInfo, "replays", state);
    }
  });
}

test("replays list: newest first, the keyboard walks the Watch replay buttons, and one opens its game", async ({
  page,
}) => {
  await page.goto(PAGE);
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(0)).toContainText("Ended today");
  await expect(rows.nth(1)).toContainText("You played SAE. Game over: you lost. Ended yesterday");
  await expect(rows.nth(2)).toContainText("Game over: a draw. Opponent: Deleted player");
  const watch = page.getByRole("button", { name: "Watch replay" });
  await watch.nth(0).focus();
  await page.keyboard.press("Tab");
  await expect(watch.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-opened", "match-1");
});
