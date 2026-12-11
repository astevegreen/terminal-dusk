// The home menu's Replays screen in a real browser (docs/design/screen-layout.md, "Home menu screens"), on a test page
// (replays/) over a fake server: at the phone size (844x390) and the desktop sizes, each state shows its words, every
// button is a whole 44 px tap target, nothing scrolls sideways, and the keyboard reaches each Watch replay in order.
import { expect, test } from "@playwright/test";
import { testScreenStates } from "./screenStates.ts";

const PAGE = "/e2e/replays/index.html";

testScreenStates(PAGE, "Replays", "replays", {
  list: "You played LIO. Game over: you won. Ended today",
  empty: "No finished online games in the last 5 days.",
  failed: "Cannot reach the server.",
  signedOut: "Sign in to see the replays of your online games.",
});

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
